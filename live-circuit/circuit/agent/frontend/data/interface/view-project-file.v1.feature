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
      | SHOWN      | success        | The selected view shows the current file.        | read.status is "SHOWN" |
      | NEEDS_EDIT | failure        | The editor shows the error beside the SEJ JSON.  | read.status is "NEEDS_EDIT" |
    And it calls its providers
      | step | provider   | kind   | takes           | spec       | what it is asked for                           |
      | read | sej-editor | module | project-file.v1 | sej-editor | Keep the text, selection and scroll position.   |
      | draw | ide-js     | module | project-file.v1 | ide-js     | Draw the current circuit in the same tab.       |
      | run  | run-scenario-circuit | platform | project-file.v1 | run-scenario-circuit | Run the working file with the selected fixture. |
      | compile | compile-gherkin | capability | project-file.v1 | compile-gherkin | Compile the saved Gherkin at its exact digest using the selected estate revision. |
      | saved | read-agent-project | capability | project-file.v1 | read-agent-project | Read the project's files as they were last kept. |
      | keep | send-agent-message | capability | project-file.v1 | send-agent-message | Keep the change with the project. |
      | runs | run-reads | module | project-file.v1 | workbench/js/reads.js | Read a recorded run, its calls and its answer. Reading admits no run. |
      | ports | estate-circuits | platform | project-file.v1 | /workspace/circuits | Read a provider's current revision and contracts from the estate. |
      | active | host-catalog-active | platform | project-file.v1 | /workspace/host-catalog/active | Read the capabilities the active catalogue publishes, each by its digest. |
      | documents | project-store | capability | project-file.v1 | project-store | Read a project document by its kind and digest. |

  @scenario:open-project @providers:sej-editor,ide-js,read-agent-project
  Scenario: Open any project in Project code
    Given the project has a built or transformed circuit
    When the engineer opens the project
    Then Explorer offers every SEJ file in the project
    And a saved build opens its SEJ JSON beside the circuit with its feature in another tab
    And the saved operations are present in the compiled circuit
    And the first circuit supports the same source navigation as Circuit
    And a field with more than one allowed type keeps its declared types
    And opening the project runs no fixture

  @scenario:reopen-saved-files @providers:sej-editor,ide-js,read-agent-project,run-reads
  Scenario: Reopen every file that Project code reports as saved
    Given Propose Project Scenarios saved two fixtures on one line of 201872 characters
    When I reopen the project
    Then Explorer opens fixtures/transform-derive-project-events.json with both fixtures unchanged
    And every other saved file is still available
    And opening the project runs no fixture

  @scenario:isolate-file @providers:sej-editor,ide-js,read-agent-project
  Scenario: Keep working when one file cannot be read
    Given one saved file has an invalid edit
    When I open the project
    Then I can still open the other files in Explorer
    And Project code keeps the unreadable file out of the working copy
    And the project list remains available

  @scenario:explain-file-error @providers:sej-editor,ide-js,read-agent-project
  Scenario: See what needs repair
    Given a saved edit cannot be applied
    When I open the project
    Then Project code names the affected file
    And I see the rule that failed and how to correct the edit
    And the message does not disclose the file contents

  @scenario:recompile-project @providers:sej-editor,ide-js
  Scenario: Keep every operation when the feature compiles again
    Given a saved circuit has provider calls and local operations
    When the engineer reopens the project or edits its feature
    Then each operation keeps its name, expression and place among the calls
    And an incompatible edit names the affected operation and keeps the last compiled circuit
    And the editor shows the same circuit that Build uses

  @scenario:review-provider-change @providers:sej-editor,ide-js
  Scenario: Change the provider without losing the operation
    Given my saved feature calls a provider that the estate cannot resolve
    When I change its name in the provider table
    Then I see each affected operation with the old and new provider names
    And the previous circuit stays saved until I press Apply provider changes
    And applying keeps the operation names, compatible edits and fixture inputs
    And the new providers need fresh bindings and evidence
    And I cannot approve a missing operation or replace a local rule with a provider

  @scenario:map-each-request @providers:sej-editor,compile-gherkin,ide-js
  Scenario: Generate a bounded call for each verified item
    Given my feature names an ordered list from an earlier step
    When I map request fields from that list with each and an explicit limit
    Then the circuit sends one request per item in order within the limit
    And an empty list sends no request
    And I see a line error for conflicting lists, invalid bounds or an unknown source
    And I can derive fields from fixed text patterns and slices in my rule rows
    And opening the generated circuit sends no request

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

  @scenario:editor-shortcuts @providers:sej-editor,ide-js
  Scenario: See what I can do with the code under my pointer
    Given I am reading SEJ JSON with the caret on another line
    When I right-click a name, an expression or its line number
    Then a menu beside my pointer names the component and shows its shortcuts
    And Shift+F10 opens the same menu at the caret
    And Escape closes it without changing my text, selection, breakpoint or run
    And my caret and scroll position stay where they were before the right-click

  @scenario:toggle-breakpoint @providers:sej-editor
  Scenario: Stop at the operation I am investigating
    Given I am inside an operation in a built or transformed circuit
    When I choose Set breakpoint
    Then a red dot appears beside the operation name
    And I can click the dot or choose Remove breakpoint to clear it
    And F9 toggles the same breakpoint
    And setting a breakpoint leaves my file unchanged and starts no run
    And a line outside an operation offers no breakpoint

  @scenario:find-definition @providers:sej-editor
  Scenario: Find the value an expression reads
    Given a path reads an input or the result of an earlier operation
    When I choose Go to definition
    Then SEJ JSON highlights the declaration that supplies the value
    And I can open the called circuit when the operation has a local binding

  @scenario:find-references @providers:sej-editor
  Scenario: See what depends on a change before making it
    Given I am looking at a declaration or one of its uses
    When I choose Go to references
    Then I see the lines that refer to it in the current file
    And I can visit each reference with Next use and Previous use
    And matching words in descriptions and literal data are excluded
    And I see No references when nothing reads it

  @scenario:highlight-component @providers:sej-editor,ide-js
  Scenario: See where this line belongs in the circuit
    Given I am reading an input, operation, provider or outcome in SEJ JSON
    When I choose Go to circuit component
    Then Circuit opens in the same tab with that component highlighted
    And the running preview and any paused step stay where they are
    And selecting the component takes me back to its declaration

  @scenario:debug-shortcuts @providers:sej-editor,run-scenario-circuit
  Scenario: Follow a fixture without leaving the editor
    Given I have chosen a fixture and set a breakpoint
    When I choose Debug file
    Then I see the paused step and the values available there
    And I can right-click a later operation and choose Run to cursor
    And I can step, continue or stop from the same menu
    And an earlier breakpoint still stops the run
    And Circuit view and Scenario run show the same pause and final outcome as the file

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

  @scenario:gherkin-source @providers:sej-editor,ide-js
  Scenario: Go from a Gherkin line to its SEJ
    Given I open a feature in the editor
    When I right-click a line and choose Go to SEJ
    Then the matching circuit opens at the input, event, operation or outcome for that line
    And F12 reaches the same declaration without starting a run
    And a stale feature offers the pinned circuit with a warning instead of an unproven line

  @scenario:canonical-feature @providers:sej-editor,ide-js
  Scenario: Check the feature before building its circuit
    Given I open a circuit in Project code
    When I choose its canonical feature
    Then I see the original Gherkin and the revision it describes
    And a missing, invalid or conflicting feature prevents Build from replacing the last assembly
    And I can still inspect the running declaration

  @scenario:keep-provider-binding @providers:ide-js,estate-circuits,read-agent-project,send-agent-message
  Scenario: Keep the provider I bind in Build
    Given my feature calls a declared estate capability
    When I press Bind providers
    Then I see the saved binding in Explorer
    And the project identifies its own feature and binding edits by their paths in Explorer
    And the binding names the provider revision and its input and result contracts
    And I can reopen the project and send a request without binding again
    And a failed save keeps my previous bindings and tells me what failed
    And a failed bind names each provider it could not bind and why
    And a changed declaration stops the request before it runs

  @scenario:bind-estate-ports @providers:ide-js,host-catalog-active,estate-circuits,send-agent-message
  Scenario: Bind every provider the estate declares, ports included
    Given my feature calls a capability, an estate port and a provider the estate does not declare
    When I press Bind providers
    Then the capability and the port are each bound to their current estate revision
    And the port's binding says the estate declares no input or result contract for it
    And the provider the estate does not declare stays unbound and is named with the reason
    And I can press Bind providers again until every provider is bound
    And an estate read that fails saves no binding
    And a request to a port stops before it runs and says to publish the circuit first

  @scenario:rebind-providers @providers:ide-js,estate-circuits,send-agent-message
  Scenario: Refresh the providers of a saved project
    Given my scenario has a saved estate provider binding
    When I press Rebind providers in its evidence
    Then I see the current provider revision and contracts in the saved binding
    And I can reopen the project and run it against that revision
    And a failed rebind keeps the previous bindings and shows the reason
    And a local calculation offers no provider to rebind

  @scenario:large-fixture @providers:ide-js
  Scenario: Keep a large provider answer without freezing the editor
    Given my last request returned a large provider answer
    When I press Write fixture
    Then I can read and edit the full request and its answers as plain text
    And Keep saves every value I reviewed
    And I can reopen the fixture file and run its checks
    And smaller files keep their syntax colours and line controls

  @scenario:worked-out-step @providers:sej-editor,ide-js
  Scenario: Compile a step the project works out itself
    Given a provider row names the transformation port
    When the Gherkin compiler writes the scaffold
    Then the step has no provider to bind and its rule is marked open
    And Bind providers asks only for the providers the feature calls
    And a project saved with a call to that port reopens with the step corrected

  @scenario:request-address @providers:sej-editor
  Scenario: Fill a request from the address in the feature
    Given a provider row gives an address and its step takes a method and a url
    When the Gherkin compiler writes the scaffold
    Then the method and url are written from the inputs and earlier answers the address names
    And a name nothing supplies leaves the url open and is shown as the reason
    And an input that could change the address leaves the url open

  @scenario:request-condition @providers:sej-editor
  Scenario: Send a request only when the feature says so
    Given a provider row begins with Only when and gives an earlier answer and its value
    When the Gherkin compiler writes the scaffold
    Then the request is sent only when that answer has that value
    And a condition on a step that does not come earlier is shown as the reason
    And a project saved without the condition reopens with it

  @scenario:write-step @providers:sej-editor
  Scenario: Write a rule no contract completes
    Given a step has an open expression
    When I choose Write in SEJ for that step
    Then I can edit the step and keep it in the project
    And the step keeps the name and provider its feature gives it
    And I can open a step I already wrote and change it the same way

  @scenario:scenario-evidence @providers:sej-editor,ide-js
  Scenario: See the evidence behind a scenario
    Given I open a built project
    When I expand its feature in Explorer and select a scenario
    Then I see its Gherkin, compiled SEJ, bindings, fixtures and runs in that order
    And I can open the same evidence beside the scenario title in the feature editor
    And I see Passed, Failed, Blocked, Untested or Refusal only with the reason
    And each finding opens the file or the run it comes from
    And a fixture that ends in a refusal never counts as a pass
    And selecting a scenario runs nothing

  @scenario:write-scenario-fixture @providers:sej-editor,run-scenario-circuit,send-agent-message
  Scenario: Add a fixture the scenario names
    Given the scenario names a fixture the project has not saved
    When I choose Write fixture
    Then I can enter its input, provider answers and expected outcome
    And it starts from the input and answers of my last request when I have one
    And I can run the saved fixtures from the scenario and see each result there
    And each result is still there after I reopen the project

  @scenario:retain-attempt @providers:ide-js,send-agent-message
  Scenario: Keep what stopped before a run started
    Given a binding or a request stops before the estate admits it
    When I reopen the project
    Then the scenario still shows the attempt with its provider, reason and project revision
    And the attempt keeps a digest of my input and never its values
    And an attempt on an earlier revision does not count for the current one
    And Bindings shows only failures on this revision
    And Runs shows the stage and revision of each attempt
    And a request for another scenario cannot change this verdict

  @scenario:run-preflight @providers:ide-js,sej-editor
  Scenario: See why Run stopped before I could enter a request
    Given my circuit has unfinished steps or unbound providers
    When I press Run
    Then Runs shows which steps and providers stopped me at preflight
    And the attempt survives reopening without a request or a run identifier
    And a later successful request on this revision clears the failure and keeps its history

  @scenario:keep-project-evidence @providers:ide-js,read-agent-project,send-agent-message
  Scenario: Know when my project changes are safe to close
    Given I keep a change or record a scenario result
    When I try to leave while the save is still in progress
    Then I get a warning before closing the page
    And I see Saved only after the project returns the changes
    And I can retry a failed save without losing the change

  @scenario:verify-provider-stop @providers:sej-editor,run-scenario-circuit
  Scenario: Prove where a provider stopped without inventing a response
    Given a scenario names a fixture for a missing response or a conflicting receipt
    When I run that fixture on the circuit
    Then the same check as a live request stops at the named call
    And no later call runs
    And a different step or reason fails the fixture
    And a verified stop shows as Refusal only without a successful outcome
    And I can reopen the fixture and see the exact step and reason

  @scenario:provider-receipt @providers:ide-js,run-scenario-circuit,run-reads
  Scenario: Read the same provider outcome as Explorer
    Given a provider answered my request
    When Project code reads the receipt of that run
    Then I see the declared outcome the receipt and the retained response agree on
    And a missing or undeclared outcome shows as a failed check beside the response
    And Explorer shows the same outcome for the same run

  @scenario:bind-transform-provider @providers:ide-js,estate-circuits,read-agent-project,send-agent-message,project-store
  Scenario: Bind Transform to a reviewed estate declaration
    Given I open an imported repository
    When I choose Bind provider and review the Transform provider
    Then I see its revision, contracts and the project revision
    And Bind keeps my choice for this revision without starting Transform

  @scenario:transform-feature-first @providers:ide-js,sej-editor
  Scenario: Read the experience before Transform scaffolds a circuit
    Given I open an imported repository in Project code
    When I press Transform
    Then I see the canonical Gherkin in the editor for this project
    And Explorer keeps the feature beside the original repository after I reopen the project
    And the Gherkin compiler reads the saved feature before any provider binding
    And Go to SEJ opens the scaffold for that feature revision
    And a scaffold alone gives no credit for transformed steps

  @scenario:resume-feature-first @providers:ide-js,sej-editor
  Scenario: Reach the feature when a proposal still needs scenario evidence
    Given the last verified checkpoint ended with SCENARIO_EVIDENCE_REQUIRED
    When I press Resume Transform
    Then the editor opens the feature for the imported revision
    And a missing or changed source stops compilation and names the file
    And a compiler error leaves the saved Gherkin visible with the failing line
    And I keep the last verified checkpoint and the previous Assembly

  @scenario:recover-transform @providers:ide-js,run-reads,read-agent-project,send-agent-message
  Scenario: Recover progress from a retained Transform run
    Given I open a stopped Transform run in Run history
    When I press Recover checkpoint
    Then Project code checks the original request and each retained result against the run
    And I see the verified checkpoint only after the project reads it back
    And recovery starts no Transform provider
    And a plan without a saved result cannot advance the checkpoint
    And a partial response keeps the original request envelope and every operation receipt

  @scenario:resume-transform @providers:ide-js,read-agent-project,estate-circuits,run-reads,project-store
  Scenario: Continue Transform at the first unfinished operation
    Given a Transform run stopped after some providers returned
    When I reopen the project
    Then I see the last verified checkpoint without starting a run
    And Resume Transform checks the saved inputs and provider revisions
    And I see which results it reuses and which operation runs next
    And I see the live circuit for each new provider call
    And an unconfirmed call requires reconciliation before retry
    And missing evidence identifies the blocked operation without restarting Transform
    And a failed save keeps the previous checkpoint and Assembly
    And a completed proposal waiting for evidence shows the remaining work without repeating the calls

  @scenario:resume-admitted-call @providers:ide-js,run-reads
  Scenario: Reopen Transform after a provider call starts
    Given I resumed Transform and the next provider received the request
    When I reopen the project before the response arrives
    Then the checkpoint identifies the provider run
    And Resume Transform checks the original call before using its response
    And a missing response leaves the call pending
    And Project code never sends the same request twice

  @scenario:watch-transform @providers:ide-js
  Scenario: Watch Transform run across the estate
    Given I have an imported repository or a saved Assembly
    When I press Transform
    Then the integrated circuit opens automatically in Project code
    And I see the run ID and the active call beside the circuit
    And each provider lights up as it runs
    And I can tell repeated calls to the same provider apart
    And the list of calls scrolls without pushing the circuit out of view
    And a long checkpoint summary scrolls inside its own area
    And the circuit stays visible with the outcome or failure when the run ends

  @scenario:step-live-provider @providers:ide-js
  Scenario: Step into the actual calls of a project command
    Given I press Transform with a bound provider
    When I choose Step into on its live trace
    Then I see the called provider and the operation that called it
    And I can step over a call or step out to the caller
    And holding my place lets the estate continue running
    And the circuit follows the call I select until I choose Follow live
    And I can inspect the same trace after the command stops
    And First failure selects the failed operation and shows its failure code

  @scenario:debug-prior-run @providers:ide-js,sej-editor,run-reads,project-store
  Scenario: Debug a previous failure without running the provider again
    Given I have a bound Transform provider or an imported estate capability
    When I choose Run history and open a recorded run
    Then I see its run ID, recorded result and calls in order
    And the integrated circuit stays visible as I step through the recorded calls
    And the trace selects the first failed operation even when the command completed
    And I can step through the calls and choose Repair provider
    And Compare proposal uses recorded input only when the run and operation digests both match
    And Use recorded input loads verified data into My debug input for local stepping
    And the editor explains when it cannot verify the recorded input
    And a mismatched or incomplete trace explains why I cannot use it
    And opening evidence starts no provider run

  @scenario:repair-provider @providers:sej-editor,ide-js,run-reads,estate-circuits
  Scenario: Repair the provider at the failing call
    Given I have selected an estate operation in the trace
    When I choose Repair provider
    Then I see the current declaration at that operation with its feature and fixtures
    And I can edit the expression and debug the draft without repeating the original command
    And Compare proposal checks both expressions on the same project input
    And Back to trace takes me to the same call
    And no shared revision changes until I explicitly publish a qualified repair

  @scenario:save-repair @providers:sej-editor,ide-js,read-agent-project,send-agent-message,estate-circuits
  Scenario: Save my repair and pick up where the capability failed
    Given I opened the first failure in Run history
    And I changed the failing operation in Repair provider
    When I choose Save repair draft
    Then I see Draft saved in project after Project code reads back my changes
    And reopening the same failure restores my saved SEJ at that operation
    And the original run and the shared capability are unchanged
    And if the provider changed I keep my edits and see why the save stopped

  @scenario:rerun-repair @providers:sej-editor,run-scenario-circuit
  Scenario: Rerun the saved capability on the input that failed
    Given I have a saved repair and verified input from the failed call
    When I choose Rerun repair
    Then Project code runs the entire repaired scenario locally on that input
    And I see the original failure beside the new outcome and the saved revision
    And I see Passed only when the repaired capability reaches the expected success
    And a missing input, unanswered call or unexpected result cannot pass
    And I can step from a new failure into the operation that caused it
    And changing the draft clears the result

  @scenario:confirm-estate-repair @providers:ide-js,run-scenario-circuit
  Scenario: Confirm the published repair on a fresh estate run
    Given the qualified repair is active in the estate
    And I have the original failed run open in Project code
    When I choose to rerun the capability on its verified input
    Then I see a new run ID and the revision that actually ran
    And the original failure stays beside the new result
    And I see Passed only for the repaired revision and the expected successful outcome
    And I can rerun the original caller to check the whole workflow separately
    And I stay in Project code throughout

  @scenario:debug-estate @providers:sej-editor,ide-js
  Scenario: Debug a pinned estate scenario
    Given I open a circuit from Estate capabilities
    When I set a breakpoint and press Debug file with a saved fixture or my own debug input
    Then I can step through its operations and inspect the values
    And a missing provider answer stops at the operation that needs it
    And my input and provider answers stay in this session

  @scenario:inspect-platform-provider @providers:sej-editor,ide-js
  Scenario: Debug a platform provider at its call site
    Given an estate provider has no scenario of its own
    When I open its binding in the project
    Then I see its pinned declaration and the operations in this project that call it
    And I can open a caller to set a breakpoint on that operation

  @scenario:inspect-failure @providers:ide-js
  Scenario: Understand why a project command stopped
    Given a project command failed
    When I choose Inspect failure
    Then I see the failed check, the project revision and the provider binding it requires
    And I can tell whether the provider started and open its live circuit if it did

  @scenario:estate-compiler @providers:sej-editor,compile-gherkin,ide-js,estate-circuits
  Scenario: Compile my saved feature with the estate compiler
    Given I have saved my feature in Project code
    When I press Compile feature
    Then I see the compile-gherkin revision selected for this feature
    And I can follow the provider run and open its evidence
    And the editor uses the returned specification and scaffold for the saved text
    And my compatible edits, bindings and fixtures survive reopening
    And the saved SEJ keeps its revision when only the order of object fields differs
    And after reopening I see Ready for that run in the scenario evidence
    And a change to the order of steps or to a guard stops compilation
    And opening a feature starts no provider run

  @scenario:compile-with-cases @providers:sej-editor,compile-gherkin,ide-js,estate-circuits
  Scenario: Keep the cases in my feature when the estate compiler returns its circuit
    Given Project Store MongoDB names 12 examples and supplies each one in a #@case row
    When I press Compile feature and compile-gherkin returns COMPILED for the saved text
    Then I see Compiled beside the compiler's revision
    And the circuit still shows 12 fixtures with the inputs, provider answers and expected results of those rows
    And I see the same 12 fixtures when I reopen the project
    And a compilation that would change or drop a saved fixture still stops

  @scenario:compiler-stopped @providers:sej-editor,compile-gherkin,ide-js,estate-circuits
  Scenario: Keep my circuit when the estate compiler cannot confirm the feature
    Given my last compiled circuit is saved
    When I press Compile feature and compile-gherkin is unavailable or refuses the text
    Then I see where compilation stopped and why
    And I see the line to correct when the compiler names one
    And the editor keeps my previous circuit and my feature text
    And a late answer for different text or a changed compiler cannot replace my circuit
    And a local preview is never evidence of estate compilation

  @scenario:feature-rule @providers:sej-editor,ide-js
  Scenario: Generate the first expressions from declared rule rows
    Given I name a local calculation or a request field in my canonical feature
    When I save a #@rule, #@map or #@const row for that target
    Then the editor generates its expression and shows it in SEJ JSON
    And the rule can use inputs, earlier results, constants, objects and lists
    And a duplicate, unknown or forward source points to its line and leaves the last good circuit intact
    And a rule cannot run code, call a provider or change a binding
    And reopening the feature restores its rules without starting a run

  @scenario:feature-case @providers:sej-editor,run-scenario-circuit
  Scenario: Keep a proving case with its canonical feature
    Given my feature names the example and its expected outcome
    When I supply the example input and recorded provider answers in a #@case row
    Then I can run the generated fixture in Project code
    And a different saved fixture with the same label is reported as a conflict
    And the expected result is checked independently of the outcome name
    And a refusal is never counted as a success

  @scenario:saved-project-input @providers:sej-editor,ide-js,read-agent-project
  Scenario: Load the saved project as my request input
    Given I am preparing a request in Live preview
    When I select a saved project and press Load saved project
    Then I see its feature, circuit, port files, examples and fixture evidence at the saved revision in the fields this request accepts
    And I see the revision and can check the request before sending it
    And a changed or incomplete project cannot supply evidence for a different revision
    And loading the input never edits the source project or sends the request

  @scenario:quote-rule @providers:sej-editor,ide-js
  Scenario: Generate a request template and pass the values its next step reads
    Given my feature declares an address with input and earlier result names
    When I generate the expressions for a provider request
    Then I see its template and each named value in the generated circuit
    And a rule can name the input, local values and condition of a generated calculation
    And generating the expression never evaluates it or sends a request

  @scenario:invalid-file @providers:sej-editor
  Scenario: Correct an invalid edit
    Given the working file has an error
    When the editor checks the edit
    Then SEJ JSON stays open with the error and Circuit is unavailable
