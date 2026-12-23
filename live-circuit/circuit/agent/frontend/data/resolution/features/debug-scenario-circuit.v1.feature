@capability:debug-scenario-circuit.v1
Feature: Debug a failing scenario and verify a fix
  As an engineer
  I want to reproduce an issue, trace the first incorrect effect to its source and review a fix with my agent
  So that I can restore the promised behavior without breaking a downstream consumer.

  Start from a failed check or an unexpected execution. Keep its revision, circuit, inputs, provider responses, expected outcome and observed effects. Reproduce it in isolation before changing anything. Trace the first divergence through the responsible operation, provider, binding and original source. If the issue cannot be reproduced or localized, report the missing evidence and keep the issue open. Show the proposed change, its reason and affected consumers. Apply a reviewed fix to a separate working revision. Preserve the original expectation, failing evidence and published revision. Rerun the same fixture and affected consumers through their bound kernels. Show the before and after results. Any missed check keeps the issue open and blocks publication. A verified fix returns to the ordinary publication process. Work directly in the transformed SEJ project. Keep the canonical feature and imported code available for comparison. Offer context-aware IntelliSense, diagnostics and editable SEJ. Save the reviewed change in a working revision and run those exact contents. During debugging, step into a declared call, step over a local operation and step out to the caller. Keep the active file, line, input, provider, returned values, call stack and circuit position synchronized. A later visit to the same provider remains distinct. Keep the file explorer alongside the debugger. Each step highlights the active circuit file, including calls and returns across files. Hiding or restoring the sidebar must preserve the paused frame and working edits.

  Background:
    Given the input scenario-debug-request.v1
      | field    | type   | what it is                                                                                                  | schema                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
      | revision | string | The revision where the issue occurred, by the digest of its circuits.                                       | {"type":"string","pattern":"^sha256:[0-9a-f]{64}$"}                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
      | circuit  | string | The affected scenario circuit, by its content digest.                                                       | {"type":"string","pattern":"^sha256:[0-9a-f]{64}$"}                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                |
      | evidence | object | The failing fixture or invocation, with its original input, answers, expected outcome and observed effects. | {"type":"object","additionalProperties":false,"required":["kind","id","input","answers","expected","observed"],"properties":{"kind":{"enum":["fixture","invocation"]},"id":{"type":"string","minLength":1,"maxLength":120},"input":{"type":"object"},"answers":{"type":"object"},"expected":{"type":"string","minLength":1,"maxLength":80},"observed":{"type":"object","required":["outcome","effects"],"properties":{"outcome":{"type":["string","null"],"maxLength":80},"effects":{"type":"array","items":{"type":"string","maxLength":200}}}}}} |
    When Reproduce the issue, locate the first divergence, review the proposed repair and check it against the original obligation and all affected consumers.
    Then it ends at one of its outcomes in scenario-debug-result.v1
      | outcome      | classification | what it means                                                                                                       | decided by |
      | FIX_VERIFIED | success        | The original failure is resolved on the working revision and every affected check holds. Publication is separate.   |            |
      | ISSUE_OPEN   | failure        | Reproduction, diagnosis, repair or regression evidence is missing or a check still fails. Keep publication blocked. |            |
    And it calls its providers
      | step      | provider             | kind     | takes | spec | what it is asked for                                                                                                    |
      | files     | sej-editor           | module   |       |      | Open original files, edit and validate the working SEJ, follow declared calls and show the exact revision under review. |
      | reproduce | run-scenario-circuit | platform |       |      | Replay the original inputs in isolation through the bound kernels.                                                      |
      | compare   | invocation-join      | module   |       |      | Show the first difference between the promised and observed effects on the circuit.                                     |
      | inspect   | ide-js               | module   |       |      | Keep the failing case, selected operation, proposed edit and working revision in view.                                  |
      | locate    | scenarios-js         | module   |       |      | Trace the failing operation to the responsible provider and original source.                                            |
      | repair    | transformation-agent | agent    |       |      | Explain the cause, propose a bounded change and apply the reviewed fix to a working revision.                           |
      | verify    | verify-scenario      | platform |       |      | Rerun the original case and all affected consumers before reporting a verified fix.                                     |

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
