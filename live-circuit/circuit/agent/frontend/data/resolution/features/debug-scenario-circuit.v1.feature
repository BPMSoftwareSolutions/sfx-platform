@capability:debug-scenario-circuit.v1
Feature: Debug a failing scenario and verify a fix
  As an engineer
  I want to reproduce an issue, trace the first incorrect effect to its source and review a fix with my agent
  So that I can restore the promised behavior without breaking a downstream consumer.

  Start from a failed check or an unexpected execution, keeping its revision, circuit, inputs, provider responses, expected outcome and observed effects. Reproduce it in isolation before changing anything, then trace the first divergence through its operation, provider, binding and original source. If it can’t be reproduced or localized, report the missing evidence and keep the issue open. Show the proposed change, its reason and affected consumers, and apply a reviewed fix only to a separate working revision, keeping the original evidence. The affected consumers are every scenario whose circuit calls the repaired circuit through a declared call, and every case that reaches the changed operation. Rerun the same fixture and those consumers through their bound kernels and show both results. A rerun always runs: no kept evidence or earlier run stands in for it, even at a digest seen before. Any missed check keeps the issue open and blocks publication; a verified fix returns to Publish. Work in the SEJ project beside the feature and imported code, with IntelliSense, diagnostics and editable SEJ. Step into a declared call, over a local operation and out to the caller. Set a breakpoint on any operation, with or without a condition: an SEJ expression over the circuit’s inputs and earlier steps, evaluated by the kernel on the frame’s values. Continue runs to the next breakpoint whose condition holds, run to cursor to the operation under the cursor, and debugging every fixture runs each in turn; with no breakpoint reached, debugging pauses on entry. A breakpoint is never part of the SEJ or its digest. Keep the application beside the paused step: its screen, or a command-line project’s terminal, as the steps before it left it. Keep the file, line, input, provider, returned values, call stack and circuit position in step, a later visit to the same provider distinct, and the explorer beside the debugger on each step’s file; hiding it keeps the paused frame and edits.

  Background:
    Given the input scenario-debug-request.v1
      | field    | type              | what it is                                                                                                  | schema                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
      | revision | string            | The revision where the issue occurred, by the digest of its circuits.                                       | {"type":"string","pattern":"^sha256:[0-9a-f]{64}$"}                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
      | circuit  | string            | The affected scenario circuit, by its content digest.                                                       | {"type":"string","pattern":"^sha256:[0-9a-f]{64}$"}                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
      | evidence | object            | The failing fixture or invocation, with its original input, answers, expected outcome and observed effects. | {"type":"object","additionalProperties":false,"required":["kind","id","input","answers","expected","observed"],"properties":{"kind":{"enum":["fixture","invocation"]},"id":{"type":"string","minLength":1,"maxLength":120},"input":{"type":"object"},"answers":{"type":"object"},"expected":{"type":"string","minLength":1,"maxLength":80},"observed":{"type":"object","required":["outcome","effects"],"properties":{"outcome":{"type":["string","null"],"maxLength":80},"effects":{"type":"array","items":{"type":"string","maxLength":200}}}}}} |
      | working  | string (optional) | Where the failure was found on edited SEJ, the working project it ran, by its working-project.v1 digest.    | {"type":"string","pattern":"^sha256:[0-9a-f]{64}$"}                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
      | approval | object (optional) | The engineer’s approval of a proposed repair: the repair by its digest, who approved it and when.           | {"type":"object","additionalProperties":false,"required":["repair","by","at"],"properties":{"repair":{"type":"string","pattern":"^sha256:[0-9a-f]{64}$"},"by":{"type":"string","minLength":1,"maxLength":200},"at":{"type":"string","format":"date-time"}}}                                                                                                                                                                                                                                                                                        |
    When Reproduce the issue, locate the first divergence, review the proposed repair and check it against the original obligation and all affected consumers.
    Then it ends at one of its outcomes in scenario-debug-result.v1
      | outcome      | classification | what it means                                                                                                       | decided by                      |
      | FIX_VERIFIED | success        | The original failure is resolved on the working revision and every affected check holds. Publication is separate.   | verify.status is "FIX_VERIFIED" |
      | ISSUE_OPEN   | failure        | Reproduction, diagnosis, repair or regression evidence is missing or a check still fails. Keep publication blocked. | verify.status is "ISSUE_OPEN"   |
    And it calls its providers
      | step      | provider             | kind     | takes                                                                                                                                                                 | spec                 | what it is asked for                                                                                                                                          |
      | files     | sej-editor           | module   | repository-transformation-result.v1, component-source.v1, circuit-selection.v1, scenario-verification.v1, scenario-run.v1, scenario-repair.v1, debug-pause.v1         | sej-editor           | Open original files, edit and validate the working SEJ, set breakpoints and their conditions, follow declared calls and show the exact revision under review. |
      | reproduce | run-scenario-circuit | platform | scenario-debug-request.v1, scenario-repair.v1, working-project.v1, debug-session.v1                                                                                   | run-scenario-circuit | Replay the original inputs in isolation through the bound kernels, pause where a breakpoint’s condition holds and capture what the user sees after each step. |
      | compare   | invocation-join      | module   | scenario-run.v1, run-output.v1, project-assembly.v1, debug-pause.v1                                                                                                   | invocation-join      | Show the first difference between the promised and observed effects on the circuit, and the application beside each paused step.                              |
      | inspect   | ide-js               | module   | feature-spec, component-source.v1, scenario-verification.v1, scenario-run.v1, scenario-repair.v1, scenario-debug-result.v1                                            | ide-js               | Keep the failing case, selected operation, proposed edit and working revision in view.                                                                        |
      | locate    | scenarios-js         | module   | circuit-selection.v1, scenario-verification.v1, scenario-run.v1                                                                                                       | scenarios-js         | Trace the failing operation to the responsible provider and original source.                                                                                  |
      | repair    | transformation-agent | agent    | scenario-debug-request.v1, component-source.v1, scenario-verification.v1, scenario-run.v1, scenario-execution-result.v1, scenario-debug-result.v1, working-project.v1 | transformation-agent | Explain the cause, propose a bounded change and apply the reviewed fix to a working revision.                                                                 |
      | verify    | verify-scenario      | platform | scenario-repair.v1, working-project.v1                                                                                                                                | verify-scenario      | Rerun the original case and all affected consumers before reporting a verified fix.                                                                           |

  @scenario:reproduce-issue @providers:run-scenario-circuit,invocation-join
  Scenario: Reproduce an unexpected result
    Given a fixture exposed an unexpected outcome
    When the scenario runner repeats the original input
    Then the run overlay shows the expected and observed effects

  @scenario:locate-divergence @providers:ide-js,scenarios-js
  Scenario: Locate the first incorrect effect
    Given the same failure occurred again
    When the engineer selects the first divergent operation in the circuit view
    Then the scenario reader identifies its provider and original source

  @scenario:set-breakpoint @providers:sej-editor
  Scenario: Set a breakpoint on an operation
    Given the circuit file of the failing operation is open
    When the engineer sets a breakpoint beside the operation in the project editor
    Then the project editor marks the operation and lists the breakpoint

  @scenario:condition-breakpoint @providers:sej-editor
  Scenario: Give the breakpoint a condition
    Given a breakpoint is set on an operation
    When the engineer writes its SEJ condition in the project editor
    Then the project editor checks it reads only inputs and earlier steps

  @scenario:debug-fixtures @providers:sej-editor,run-scenario-circuit
  Scenario: Pause only where the condition holds
    Given a conditional breakpoint is set
    When the engineer debugs every fixture in the project editor
    Then the scenario runner pauses only in the fixtures where the condition holds

  @scenario:run-to-cursor @providers:sej-editor,run-scenario-circuit
  Scenario: Run to the cursor
    Given execution is paused before an earlier operation
    When the engineer runs to the cursor in the project editor
    Then the scenario runner pauses at the operation under the cursor

  @scenario:watch-application @providers:run-scenario-circuit,invocation-join
  Scenario: Watch the application change at each step
    Given the application stands beside the paused step
    When the engineer steps over the operation
    Then the scenario runner completes it
    And the run overlay shows the application as the user sees it

  @scenario:propose-fix @providers:transformation-agent
  Scenario: Review a proposed fix
    Given a source change explains the failure
    When the SideFX agent proposes a fix
    Then the engineer sees the change and which consumers it affects

  @scenario:inspect-sej @providers:sej-editor
  Scenario: Inspect the executable definition behind a change
    Given the proposed repair affects a bound operation
    When the engineer follows the binding
    Then the project editor opens its SEJ file at the affected step

  @scenario:assist-edit @providers:sej-editor
  Scenario: Get a completion for an executable value
    Given a step has a declared constraint
    When the engineer requests IntelliSense in the project editor
    Then the suggested value identifies its source

  @scenario:edit-sej @providers:sej-editor
  Scenario: Edit the working file
    Given the engineer selected a suggested change
    When the project editor validates the edit
    Then the working SEJ shows the new value and the original remains unchanged

  @scenario:apply-fix @providers:transformation-agent,ide-js
  Scenario: Apply the reviewed change in isolation
    Given the engineer approves the proposed change
    When the SideFX agent applies it
    Then the circuit view shows a working revision and preserves the failing one

  @scenario:retry-failure @providers:run-scenario-circuit,invocation-join
  Scenario: Repeat the original failing case
    Given a working revision contains the fix
    When the scenario runner tests the edited SEJ with the same fixture
    Then the run overlay compares both results with the expectation

  @scenario:verify-fix @providers:verify-scenario
  Scenario: Check for regressions
    Given the original case now passes
    When the verifier reruns every affected scenario and downstream consumer
    Then the engineer sees whether the fix is ready for publication

  @scenario:pause-file @providers:sej-editor,run-scenario-circuit
  Scenario: Start a debugging session at a call
    Given an integrated circuit has a fixture
    When the engineer starts debugging from the project editor
    Then the scenario runner pauses at the first call with its inputs

  @scenario:step-into @providers:sej-editor,invocation-join
  Scenario: Step into the called circuit
    Given execution is paused on a declared call
    When the engineer steps into it in the project editor
    Then the run overlay follows the active step into the called file

  @scenario:step-over @providers:sej-editor,invocation-join
  Scenario: Inspect the next operation
    Given the current operation can return a value
    When the engineer steps over it in the project editor
    Then the run overlay shows the returned value and highlights the next operation

  @scenario:step-out @providers:sej-editor,invocation-join
  Scenario: Return to the caller
    Given a called circuit has completed its work
    When the engineer steps out in the project editor
    Then the run overlay restores the caller’s file and shows the response

  @scenario:review-debugging @providers:ide-js
  Scenario: Review the repair evidence
    Given a repair has been checked
    When the engineer opens the comparison in the circuit view
    Then the engineer sees the checks performed and the manual work avoided
