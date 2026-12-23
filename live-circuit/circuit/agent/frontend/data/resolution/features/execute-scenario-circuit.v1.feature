@capability:execute-scenario-circuit.v1
Feature: Execute a published circuit on project input or computational fixtures and watch the application respond
  As an engineer
  I want to run the entire integrated circuit through its kernels, edit fixture data and watch the application or terminal respond in real time
  So that I can compare the promised outcome with the application’s actual response and follow it back to the responsible provider.

  Choose current project input, a computational fixture or the full fixture set for the integrated circuit. For each fixture, start with an isolated working copy of its inputs and declared provider answers. Run every reached operation through its bound kernel. Carry real results across internal calls and isolate external effects. Compare the observed result with the original expectation, including expected refusals and prevented effects. Each valid edit starts a fresh run immediately. Invalid data clears obsolete results and identifies the field. Discarding edits restores the original fixture. Trials never change verification evidence, published data or the project. Animate the project’s own interface alongside the active circuit path or stream the terminal as output arrives. Keep each event tied to its case, input revision, invocation and provider. Only the latest run may update its display. Retain each case’s expected and actual outcome for inspection. A mismatch in one case must remain visible as the others run. For a UI project, show the application’s rendered state, including the user’s selection, visible changes and any refusal or error. For a CLI project, show the invoked command, standard output, standard error and exit status in the terminal. Preserve the output while the engineer inspects the circuit. Switching runs replaces both together. The result must belong to the selected run, revision, input and circuit. A trace, status, digest, earlier run or expected result alone cannot demonstrate what the user received. If the output is missing or belongs to another run, show that the outcome could not be confirmed. Run the exact SEJ buffer against isolated fixtures before publishing. Validate the edited source first. Bind results to its content digest and selected fixture. Never run an older version in place of invalid edits. Keep the Explorer beside the assembly and output. Highlight the selected circuit file. Opening it preserves the case.

  Background:
    Given the input scenario-run-request.v1
      | field         | type              | what it is                                                                                                | schema                                                 |
      | circuit       | string            | The circuit to run, by its content digest: a published circuit or the working SEJ file.                   | {"type":"string","pattern":"^sha256:[0-9a-f]{64}$"}    |
      | mode          | string            | Run on the project, one fixture or the integrated fixture set.                                            | {"type":"string","enum":["project","fixture","suite"]} |
      | fixture       | string (optional) | The fixture, or the integrated circuit’s fixture set, by its identity. Left out on project input.         | {"type":"string","pattern":"^[a-z][a-z0-9-]*$"}        |
      | input         | object            | Current project input, or the working copy of the fixture’s inputs and controlled answers.                | {"type":"object"}                                      |
      | inputRevision | string            | The supplied input, by its digest. Each valid edit makes a new one, and only its run updates the display. | {"type":"string","pattern":"^sha256:[0-9a-f]{64}$"}    |
      | working       | string (optional) | For an edited working file, the working project that holds it, by its working-project.v1 digest.          | {"type":"string","pattern":"^sha256:[0-9a-f]{64}$"}    |
    When Run the selected input or fixtures through the published circuit and stream each effect alongside the active call.
    Then it ends at one of its outcomes in scenario-execution-result.v1
      | outcome    | classification | what it means                                                                                                                         | decided by |
      | EXECUTED   | success        | The declared outcome reached the consumer and the engineer can inspect what this invocation displayed in the application or terminal. |            |
      | UNEXECUTED | failure        | The circuit could not run or its user-facing output could not be confirmed. Show the reason and withhold confirmation.                |            |
    And it calls its providers
      | step    | provider             | kind     | takes                                                         | spec                 | what it is asked for                                                                                                          |
      | files   | sej-editor           | module   | circuit-selection.v1, scenario-run.v1, debug-pause.v1         | sej-editor           | Open original files, edit and validate the working SEJ, follow declared calls and show the exact revision under review.       |
      | prepare | ide-js               | module   | feature-spec, scenario-run.v1                                 | ide-js               | Select the circuit and its fixtures, validate each edit and isolate working copies from published data.                       |
      | execute | run-scenario-circuit | platform | scenario-run-request.v1, working-project.v1, debug-session.v1 | run-scenario-circuit | Execute the integrated circuit through its bound kernels for each input and compare actual effects with fixture expectations. |
      | display | invocation-join      | module   | scenario-run.v1, run-output.v1, debug-pause.v1                | invocation-join      | Stream the active visit and application or terminal changes together and retain the result of each case.                      |

  @scenario:execute @providers:run-scenario-circuit,invocation-join
  Scenario: Inspect what the user received
    Given a published circuit has the engineer’s input
    When the scenario runner executes it
    Then the run overlay shows the application or terminal output beside the circuit

  @scenario:run-file @providers:sej-editor,run-scenario-circuit
  Scenario: Execute a circuit directly from its file
    Given the current SEJ file has a computational fixture
    When the engineer chooses Run in the project editor
    Then the scenario runner tests that exact version and shows its result

  @scenario:execute-providers @providers:run-scenario-circuit,invocation-join
  Scenario: Follow calls across kernels
    Given the circuit depends on several providers
    When the scenario runner calls each provider
    Then the run overlay shows which kernel ran it and what it returned

  @scenario:check-delivery @providers:run-scenario-circuit,invocation-join
  Scenario: Check what reached the consumer
    Given a provider reports a completed effect
    When the scenario runner compares the delivered result with the promised one
    Then the run overlay shows whether they match

  @scenario:inspect-output @providers:invocation-join
  Scenario: Inspect the returned result
    Given a run has produced an inspectable result
    When the engineer opens that result
    Then the run overlay shows exactly what the consumer received

  @scenario:inspect-visits @providers:ide-js,invocation-join
  Scenario: Distinguish repeated calls
    Given the circuit called the same provider more than once
    When the engineer opens the circuit view
    Then the run overlay shows each visit in order with its result

  @scenario:inspect-supplier @providers:invocation-join
  Scenario: Trace a result back to its supplier
    Given the consumer received an ordered result
    When the engineer follows the call to its supplier
    Then the run overlay shows the values in the order returned

  @scenario:trace-handoff @providers:run-scenario-circuit,invocation-join
  Scenario: Follow a request through its response
    Given a consumer requested a product
    When the scenario runner invokes the supplier
    Then the run overlay connects its response to the requesting consumer

  @scenario:inspect-kernel @providers:ide-js,invocation-join
  Scenario: Identify the kernel behind an effect
    Given the consumer received a result
    When the engineer selects the provider in the circuit view
    Then the run overlay identifies the kernel that supplied it

  @scenario:inspect-refusal @providers:run-scenario-circuit,invocation-join
  Scenario: Inspect a refused operation
    Given a required condition is missing
    When the scenario runner executes the circuit
    Then the run overlay shows the refusal and which downstream effects were prevented

  @scenario:run-fixture @providers:ide-js,run-scenario-circuit
  Scenario: Execute a computational fixture
    Given a published circuit has computational fixtures
    When the engineer selects a fixture in the circuit view
    Then the scenario runner executes a working copy through the bound kernels

  @scenario:edit-fixture @providers:ide-js,run-scenario-circuit,invocation-join
  Scenario: Try an edge case
    Given the working copy has valid input
    When the engineer edits a fixture in the circuit view
    Then the scenario runner reruns it and the run overlay updates immediately

  @scenario:invalid-fixture @providers:ide-js,invocation-join
  Scenario: Correct invalid fixture data
    Given an input has a declared constraint
    When the engineer enters an invalid value in the circuit view
    Then the run overlay clears the previous result and identifies the field

  @scenario:reset-fixture @providers:ide-js,run-scenario-circuit
  Scenario: Restore the original case
    Given the engineer has changed a fixture
    When the engineer discards the edits in the circuit view
    Then the scenario runner executes the original fixture again

  @scenario:run-integrated @providers:run-scenario-circuit,invocation-join
  Scenario: Watch the integrated circuit run every fixture
    Given the integrated circuit has a fixture set
    When the scenario runner executes every fixture
    Then the run overlay animates the application or streams terminal output alongside each call in real time

  @scenario:compare-fixtures @providers:ide-js,invocation-join
  Scenario: Inspect a result from the integrated run
    Given all fixtures have finished running
    When the engineer selects a case in the circuit view
    Then the run overlay compares expected and actual outcomes beside that case’s output

  @scenario:review-execution @providers:invocation-join
  Scenario: Review the execution
    Given the run recorded each call
    When the engineer opens the comparison
    Then the run overlay shows how many visits the engineer avoided tracing
