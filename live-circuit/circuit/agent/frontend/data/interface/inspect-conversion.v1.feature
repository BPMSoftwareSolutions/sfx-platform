@capability:inspect-conversion.v1
Feature: Inspect how a file became SEJ
  As an engineer
  I want to follow any part of a file to the SEJ it became, and back
  So that I judge a conversion by its evidence before the file is replaced.

  Inspect the conversion shows the original, its circuit and its saved SEJ as one selection. Inspecting only reads. Only a review the engineer saves changes what is kept.

  Background:
    Given the input conversion-inspection-request.v1
      | field     | type   | what it is                                                            | schema                                      |
      | file      | string | The converted file to inspect.                                        | {"type":"string","minLength":1,"maxLength":400} |
      | pair      | string | The original and the writing a link names; null for the current pair. | {"type":["string","null"],"maxLength":300}  |
      | selection | string | The part of the code or the step selected; null for none.             | {"type":["string","null"],"maxLength":300}  |
    When Inspect how a file became SEJ: show where each part of the code went, how exactly that is known, and what a reviewer decided.
    Then it ends at one of its outcomes in conversion-inspection.v1
      | outcome  | classification | what it means                                                                                   | decided by |
      | SHOWN    | success        | The original, the circuit and the SEJ show one selection.                                       | inspect.status is "SHOWN" |
      | REVIEWED | success        | The review is kept with the conversion.                                                         | inspect.status is "REVIEWED" |
      | ABSENT   | failure        | The conversion can't be opened, or the pair a link names is no longer available. Say which.     | inspect.status is "ABSENT" |
      | NOT_KEPT | failure        | The review could not be saved. Say so, and leave the conversion and the earlier review as they were. | inspect.status is "NOT_KEPT" |
    And it calls its providers
      | step    | provider            | kind            | takes                            | spec                | what it is asked for                                               |
      | inspect | inspect-js          | module          | conversion-inspection-request.v1 | agent/js/inspect.js | Tie each part of the code to its steps, and draw the selection.    |
      | read    | read-sej-conversion | capability      | conversion-inspection-request.v1 | read-sej-conversion | Read the conversion and the review kept for the file.              |
      | keep    | keep-sej-conversion | capability      | conversion-inspection-request.v1 | keep-sej-conversion | Keep the review beside the unchanged conversion.                   |
      | circuit | sej-editor          | module          | conversion-inspection-request.v1 | sej-editor          | Draw the circuit the selection went to.                            |

  @scenario:open-inspection @providers:inspect-js,read-sej-conversion,sej-editor
  Scenario: Inspect a conversion
    Given a file has a saved conversion
    When the engineer presses Inspect the conversion
    Then the original, its circuit and its saved SEJ open together
    And opening them starts no conversion and no run

  @scenario:select-code @providers:inspect-js
  Scenario: Select part of a line
    Given a conversion is open for inspection
    When the engineer clicks a word in the original
    Then the smallest expression around the word is selected
    And Selection names the circuit, the step and the field it went to
    And clicking a line number selects the whole line

  @scenario:follow-steps @providers:inspect-js,sej-editor
  Scenario: Follow each step the code went to
    Given the selected code went to several steps
    When the engineer presses Next or Previous, or chooses a step
    Then that step shows in the circuit and in the SEJ
    And Back returns to the code selected before

  @scenario:line-only @providers:inspect-js
  Scenario: See when only the line is known
    Given the saved conversion records lines and no columns
    When the engineer selects part of a line
    Then Where it went says Line only and lists every step written from that line
    And no step is shown as an exact match

  @scenario:see-unmapped @providers:inspect-js
  Scenario: See code that has no SEJ
    Given part of the original is tied to no step
    When the engineer selects code that includes it
    Then Where it went says Partly mapped or Unmapped
    And a comment or a blank says No executable behavior

  @scenario:zoom-circuit @providers:inspect-js,sej-editor
  Scenario: Zoom the circuit
    Given a circuit is open for inspection
    When the engineer zooms in or out, or presses Fit
    Then the circuit changes size and the selection stays

  @scenario:use-keyboard @providers:inspect-js
  Scenario: Inspect from the keyboard
    Given the original has the focus
    When the engineer uses the keys the page lists
    Then the selection moves, grows or jumps to the next difference or gap
    And the focus stays where it was

  @scenario:review-name @providers:inspect-js,keep-sej-conversion
  Scenario: Review the name of a step
    Given the model inferred what a step is for
    When the engineer accepts, edits or rejects the name
    Then the review is saved with the conversion and stands in History
    And the SEJ, its links to the code and its comparison stay as they were

  @scenario:decide-boundary @providers:inspect-js,keep-sej-conversion
  Scenario: Decide a proposed boundary
    Given the inspection proposes to split or join parts of the file
    When the engineer presses Accept or Decline
    Then the decision is saved with the conversion
    And no code and no SEJ changes

  @scenario:review-not-saved @providers:inspect-js,read-sej-conversion,keep-sej-conversion
  Scenario: Know when a review was not saved
    Given the kept conversion changed since it was opened, or the catalogue doesn't confirm the save
    When the engineer saves a review
    Then the page says the review could not be saved
    And the kept conversion and its earlier review stay as they were

  @scenario:copy-link @providers:inspect-js
  Scenario: Copy a link to what I am inspecting
    Given the engineer selected part of a conversion
    When the engineer presses Copy link
    Then the link names the file, the pair and the selection
    And it holds no source code

  @scenario:reopen-link @providers:inspect-js,read-sej-conversion
  Scenario: Reopen an inspection from its link
    Given the engineer has a link to an inspection
    When the engineer opens it
    Then the same part of the same conversion is selected, and nothing runs
    And a link whose pair is no longer available says so and shows no other pair
