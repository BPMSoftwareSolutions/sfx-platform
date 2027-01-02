@capability:record-walkthrough.v1
Feature: Record a walkthrough and review it
  As an engineer
  I want to record a walkthrough and check it against what really ran
  So that I can show somebody else without doing the work again.

  Nothing is captured until the engineer starts the recording, and a browser’s refusal captures nothing. Every classified value is masked before the first frame, and the engineer may mask more but never less. Each step of the walkthrough is a chapter at its time, its caption taken from the step. A chapter opens the evidence of the run it shows. Playing a recording back reads what was kept and calls nothing. Exporting writes files on the engineer’s machine, and publishing them anywhere is a separate act of theirs.

  Background:
    Given the input recording-request.v1
      | field       | type    | what it is                                                | schema                                                                                      |
      | project     | string  | The project the walkthrough worked in, by its id.         | {"type":"string","pattern":"^[A-Za-z0-9-]{1,80}$","maxLength":80}                           |
      | walkthrough | string  | The walkthrough to record, by its id.                     | {"type":"string","pattern":"^[a-z][a-z0-9-]{0,79}$"}                                        |
      | source      | string  | What is captured.                                         | {"type":"string","enum":["workspace","screen"]}                                             |
      | masks       | array   | The fields masked before the first frame, each by its id. | {"type":"array","uniqueItems":true,"items":{"type":"string","pattern":"^[a-z][a-z0-9-]*$"}} |
      | captions    | boolean | Whether captions are on.                                  | {"type":"boolean"}                                                                          |
      | narration   | boolean | Whether each caption is spoken.                           | {"type":"boolean"}                                                                          |
    When Record a finished walkthrough with every classified value masked, tie each chapter to its run and export the video.
    Then it ends at one of its outcomes in recording-result.v1
      | outcome    | classification | what it means                                                                    | decided by                    |
      | RECORDED   | success        | Every step has its chapter, the video is exported and nothing was sent anywhere. | export.status is "RECORDED"   |
      | UNRECORDED | failure        | The capture was refused or never finished. The chapters made are kept.           | export.status is "UNRECORDED" |
    And it calls its providers
      | step   | provider                 | kind       | takes                                                   | spec                     | what it is asked for                                                               |
      | record | record-walkthrough       | module     | recording-request.v1                                    | record-walkthrough       | Ask for the capture, mask every classified value and keep a chapter for each step. |
      | export | export-walkthrough-video | capability | recording.v1                                            | export-walkthrough-video | Write the video, its captions and its chapters as files on the engineer’s machine. |
      | review | native-project-js        | module     | recording.v1, walkthrough-video.v1, recording-result.v1 | native-project-js        | Show the frame, the captions and the run behind each chapter.                      |

  @scenario:choose-capture @providers:record-walkthrough,native-project-js
  Scenario: Choose what’s captured
    Given the walkthrough is finished
    When the engineer chooses what the screen recorder captures
    Then the code workspace shows one frame as it would look and captures nothing

  @scenario:recover-denied @providers:record-walkthrough,native-project-js
  Scenario: Recover from a refusal
    Given the browser refuses the first request
    When the screen recorder answers that it was refused
    Then the code workspace says nothing was captured and offers to ask again

  @scenario:preview-masking @providers:record-walkthrough,native-project-js
  Scenario: See what’s masked
    Given an account and a secret reference are in the frame
    When the screen recorder masks both before the first frame
    Then the code workspace shows them covered and lets the engineer cover more

  @scenario:keep-interrupted @providers:record-walkthrough,native-project-js
  Scenario: Keep what was recorded
    Given a recording has already started
    When sharing stops and the screen recorder stops with it
    Then the code workspace keeps every chapter already made

  @scenario:carry-on @providers:record-walkthrough,native-project-js
  Scenario: Carry on
    Given some chapters are kept
    When the screen recorder carries on from the next step
    Then the code workspace shows a chapter for every step at its time

  @scenario:review-captions @providers:native-project-js
  Scenario: Rewrite a caption
    Given each chapter takes its caption from its step
    When the engineer rewrites one and turns narration on
    Then the code workspace shows the new words under that chapter

  @scenario:jump-to-evidence @providers:native-project-js
  Scenario: Go from a time to its run
    Given a chapter shows a run
    When the engineer jumps to its time
    Then the code workspace opens that run’s evidence

  @scenario:replay-recording @providers:native-project-js
  Scenario: Play it back
    Given the recording is whole
    When the engineer plays it back
    Then the code workspace starts no run

  @scenario:export-video @providers:export-walkthrough-video,native-project-js
  Scenario: Export the video
    Given the engineer has reviewed it
    When the video producer writes the video, its captions and its chapters
    Then the code workspace lists each file and uploads none

  @scenario:record-savings @providers:native-project-js
  Scenario: See what recording it saved
    Given each step of this was recorded
    When the engineer opens the comparison
    Then the code workspace counts the work that nobody did by hand
