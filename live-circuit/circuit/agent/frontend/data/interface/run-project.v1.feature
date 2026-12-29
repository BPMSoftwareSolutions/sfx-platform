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
      | READY | success | The requested work completed. | open.status is "READY" |
      | BLOCKED | failure | The project says what is missing or failed. | open.status is "BLOCKED" |
    And it calls its providers
      | step | provider | kind | takes | spec | what it is asked for |
      | read | run-reads | module | run-project-request.v1 | run-reads | Read the source run and every page of its evidence. |
      | declared | estate-circuits | platform | run-project-request.v1 | estate-circuits | Read the current contracts of the capabilities a source run reached. |
      | open | ide-js | module | run-project-request.v1 | ide-js | Open the project's saved SEJ and canonical features. |
      | replay | sej-editor | module | run-project-request.v1 | sej-editor | Generate and run the fixtures on the project's circuits. |
      | build | assemble-software | platform | assemble-software-request.v1 | assemble-software | Assemble the checked page. |
      | send | run-scenario-circuit | platform | run-project-request.v1 | run-scenario-circuit | Send the engineer's input to the selected entry. |
      | follow | run-stream | module | run-project-request.v1 | run-stream | Follow the admitted run and draw its circuits from their events. |
      | present | explorer-experience | module | run-project-request.v1 | explorer-experience | Show the run through Explorer's UI/UX contracts. |

  @scenario:all-scenarios @providers:ide-js,run-reads
  Scenario: Find every scenario the run reached
    Given I created a project from a run
    When I open project.json in Estate capabilities
    Then I see each scenario visit in order with its capability and cursor
    And I can open its SEJ circuit and canonical feature

  @scenario:run-experience @providers:ide-js,run-reads,explorer-experience
  Scenario: Generate the application from the run experience
    Given I select Create a user interface for a run
    When I open the project in Build
    Then Run opens the run experience as the application
    And I see the same stages, sources, figures, charts and report as in Explorer
    And I can inspect the component bindings in experience/run.json
    And opening the application sends no live request

  @scenario:experience-controls @providers:ide-js,explorer-experience,run-reads,sej-editor
  Scenario: Generate an engineering project from the executive report run alone
    Given the run reached the executive financial report
    When I press Create with Create a user interface selected
    Then Build contains the canonical feature, compiled page SEJ, provider binding and fixtures
    And the provider revision matches the report circuit in this run
    And the application includes Ticker, Fixtures, Live and Generate report
    And I need no other project, file import or hand-written circuit

  @scenario:experience-source @providers:ide-js,explorer-experience,sej-editor
  Scenario: Work on the source behind the application
    Given I open the generated project in Project code
    When I open Experience source
    Then I can inspect the code that draws the stages, charts and report
    And I can follow a component to its data binding and scenario circuit
    And I can edit a component and build the changed application
    And reopening the project keeps the change without changing Explorer

  @scenario:standalone-application @providers:ide-js,explorer-experience,run-reads,sej-editor
  Scenario: Run the assembled application on its own
    Given the page and the source run passed their fixture and coverage checks
    When I open the assembled application outside Project code
    Then it starts from its own entry and sources without opening Explorer or another project
    And Fixtures uses recorded evidence without a live request, save or delivery
    And only Generate report in Live sends the validated ticker to the bound provider
    And a missing source or a changed revision stops the application and names the problem

  @scenario:application-source-tree @providers:ide-js,explorer-experience,run-reads,sej-editor
  Scenario: Develop the assembled application outside SideFX
    Given I have saved and assembled the generated project
    When I press Download source
    Then I get the entry page, editable renderer, styles and client dependencies
    And I get the Gherkin, JSON contracts, component bindings, SEJ, fixtures and checked build
    And I can serve the files on a web server and change the UI code without changing Explorer
    And the application reads its own files without opening Project code or fetching a saved project
    And the setup guide explains authenticated access to recorded evidence and live providers
    And the download contains no session credentials, request history or recorded provider answers

  @scenario:experience-review @providers:ide-js,explorer-experience
  Scenario: Review the behavior of the generated application
    Given the application has a canonical feature and a JSON behavior contract
    When I review the generated sources
    Then each scenario names its providers, implementation and checks
    And a changed clause or missing binding fails the check
    And a missing component cannot be replaced by a link to Explorer

  @scenario:request-experience @providers:explorer-experience,run-stream
  Scenario: Watch the experience of the request I made
    Given I selected Fixtures or Live
    When I press Generate report
    Then Experience shows the stages, sources, figures and charts for that request
    And I can see published values while my request runs
    And Expand experience and Show beside trace change the space for the application
    And the written report and circuit trace remain available
    And changing the request clears the previous experience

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
    And the assembler must return the digest of this page's manifest with every fixture accounted for
    And I see why a blocked build stopped

  @scenario:review-assembler @providers:ide-js,assemble-software
  Scenario: Review the assembler after editing a page
    Given this project's only binding is an assembler for an earlier revision
    When I review the assembler in Bind assembler
    Then I see the current source revision and the selected declaration
    And only Bind saves the new choice
    And Assemble still refuses a stale binding

  @scenario:bound-coverage @providers:ide-js,sej-editor
  Scenario: Check every status on the bound provider
    Given the binding names a provider revision and its input and result contracts
    When I check coverage for a page that branches on the provider's status
    Then the verifier tries the statuses the matching saved declaration admits
    And a missing bound or a missing outcome stops assembly

  @scenario:built-page @providers:ide-js,run-scenario-circuit
  Scenario: Run the assembled page
    Given the assembled page takes a request and has no declared form or report interface
    When I press Run
    Then I see the input for the circuit named by the manifest
    And only Send request calls its bound providers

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

  @scenario:live-children @providers:run-scenario-circuit,run-stream
  Scenario: Watch each child circuit execute
    Given I have entered a fresh request in Live preview
    When I press Send request
    Then I see each admitted provider's run and its child calls as they arrive
    And I see every scenario visit in order including repeated calls
    And I can select a visit to see its circuit and outcome without running it again
    And Follow live returns to the latest event
    And the response keeps the trace until I change the request
    And missing circuit evidence is shown as unavailable

  @scenario:watch-invocation @providers:ide-js,run-stream
  Scenario: Watch one circuit in the running trace
    Given Live preview shows several circuits
    When I select a circuit in the trace
    Then I see that invocation on its own circuit
    And I see the matching project circuit while live details load
    And I can zoom, pan and fit the circuit
    And its steps and outcome update as they arrive
    And I follow execution into each child and back to its caller
    And I see each circuit in order when several calls arrive together
    And I can distinguish repeated calls to the same capability
    And I can hold the circuit or select an executed operation to inspect its SEJ
    And Follow live shows the current circuit and its latest observation
    And Back to trace returns to the other circuits without another request

  @scenario:inspect-call @providers:ide-js,run-stream
  Scenario: Follow one of several calls to the same capability
    Given the trace contains repeated calls
    When I select a circuit or press Inspect SEJ
    Then I can choose the exact invocation and see its caller and children
    And I can move back and forward without losing the selected call
    And closing the inspector returns to the trace at that call

  @scenario:inspect-expressions @providers:ide-js,sej-editor,run-stream
  Scenario: Inspect each executed operation and expression
    Given I selected an invocation in a live or fixture trace
    When I select an operation or expression
    Then I see the cursor, status, duration and available input and output evidence
    And I can search, step through the evidence and locate a failure
    And I see the matching project SEJ or why it is unavailable
    And a digest alone never displays a value

  @scenario:debug-visit @providers:ide-js,sej-editor,run-reads
  Scenario: Work on the selected circuit in the project editor
    Given I am inspecting a completed call that matches a saved scenario
    When I open Project SEJ or Canonical feature
    Then I reach the selected scenario in the local debugger
    And I can set a breakpoint and debug the selected fixture locally
    And a source fixture is labelled separately from the live run
    And Step into opens the recorded child at its first operation
    And Step out returns to the next operation in the caller
    And Continue stops at a breakpoint in the child
    And the breakpoint message clears when I remove it or step away
    And Back to trace restores the report and my inspection without another request

  @scenario:reopen-request @providers:ide-js,run-reads
  Scenario: Reopen a previous live report trace
    Given this project kept a provider run ID
    When I choose the run in Previous runs
    Then I can inspect its recorded calls and expressions without sending a request
    And a foreign or incomplete run stops with a reason

  @scenario:report-page @providers:ide-js,run-scenario-circuit
  Scenario: Use the executive report page
    Given the page declares the executive report request, result and report provider
    When I press Run
    Then I see Ticker and Generate report with Fixtures selected
    And Run live opens the same page with Live selected
    And changing the ticker or data source clears the previous report and calls

  @scenario:report-fixtures @providers:run-reads,sej-editor,estate-circuits
  Scenario: Check another source run against the saved project
    Given I entered a Fixture run ID in Fixtures
    When I press Load fixtures
    Then every invocation must pass on the saved circuits before I can use those fixtures
    And a report with a recorded owner must match the source run's principal and my exact ticker request
    And I see the active run ID and the number of invocations that passed
    And a refused run leaves the active fixtures unchanged
    And Project fixtures restores the original run without changing the saved project

  @scenario:report-replay @providers:run-reads,sej-editor
  Scenario: Generate the report from a matching source fixture
    Given I entered a ticker in Fixtures
    When I press Generate report
    Then the saved report circuit runs its linked child fixtures on the kernel
    And the trace starts at the report and shows only its own calls
    And I can follow every call, scenario and return in Fixture replay
    And a missing or ambiguous fixture stops the request without calling a live provider

  @scenario:report-live @providers:run-scenario-circuit,run-stream
  Scenario: Generate the report with live data
    Given I entered a ticker in Live
    When I press Generate report
    Then the page checks the uppercase ticker and binding before sending one request
    And I can follow every child circuit while it runs

  @scenario:report-result @providers:ide-js
  Scenario: Read the report beside its evidence
    Given the report provider returned a result for my ticker
    When the page reaches its outcome
    Then I see the company, score, grade, save and delivery results
    And I can read the report sections and tables
    And Validation findings shows the errors and warnings even when the report is ready
    And Validation findings stays open while I inspect child calls
    And missing report content is shown as unavailable

  @scenario:download-report @providers:ide-js
  Scenario: Keep a copy of the report I am reading
    Given the report for my ticker is open
    When I press Download Markdown
    Then I get a Markdown file named after the ticker
    And it holds the report exactly as the provider delivered it
    And the download sends no request
    And a report with missing or changed content offers no download
