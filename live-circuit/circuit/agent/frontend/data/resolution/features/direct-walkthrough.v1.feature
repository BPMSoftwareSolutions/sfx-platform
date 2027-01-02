@capability:direct-walkthrough.v1
Feature: Watch an agent do the work and direct it
  As an engineer
  I want to watch an agent do this work and take over when I want to
  So that I learn it, check it and stay in charge of it.

  Nothing is guided until the engineer asks. A walkthrough is a list of steps, and each step presses and types into the same controls a person uses and names the one thing the screen must show after it. The engineer approves what may be pressed, and nothing outside it is. A step that shows something else stops the walkthrough before anything is saved. Cancelling keeps every step already made, and resuming goes on from the first one that isn’t. Each step is kept with who made it.

  Background:
    Given the input walkthrough-request.v1
      | field       | type    | what it is                                       | schema                                                                                |
      | project     | string  | The project the walkthrough works in, by its id. | {"type":"string","pattern":"^[A-Za-z0-9-]{1,80}$","maxLength":80}                     |
      | walkthrough | string  | The walkthrough to follow, by its id.            | {"type":"string","pattern":"^[a-z][a-z0-9-]{0,79}$"}                                  |
      | mode        | string  | How much the agent does.                         | {"type":"string","enum":["show","teach","assist","do"]}                               |
      | approved    | boolean | Whether the engineer approved what it may press. | {"type":"boolean"}                                                                    |
      | allows      | array   | What it may do, each in the engineer’s words.    | {"type":"array","minItems":1,"items":{"type":"string","minLength":1,"maxLength":120}} |
      | never       | array   | What it never does.                              | {"type":"array","minItems":1,"items":{"type":"string","minLength":1,"maxLength":120}} |
    When Make or teach each step of the walkthrough through the controls a person uses and stop where the screen shows something else.
    Then it ends at one of its outcomes in walkthrough-result.v1
      | outcome   | classification | what it means                                                                          | decided by                  |
      | COMPLETED | success        | Every step is made and the screen showed what each one expected.                       | guide.status is "COMPLETED" |
      | CANCELLED | success        | The engineer stopped it. Every step made is kept.                                      | guide.status is "CANCELLED" |
      | STOPPED   | failure        | A step showed something else than it expected. Nothing it was about to save was saved. | guide.status is "STOPPED"   |
    And it calls its providers
      | step   | provider          | kind     | takes                                                                  | spec              | what it is asked for                                                                                             |
      | guide  | guide-walkthrough | agent    | walkthrough-request.v1, walkthrough-observation.v1                     | guide-walkthrough | Name the next step and what it expects, and go on, wait or stop on what the screen shows.                        |
      | walk   | walk-page         | platform | walkthrough-step.v1                                                    | walk-page         | Press and type into the page’s own controls and read back what it shows.                                         |
      | direct | native-project-js | module   | walkthrough-step.v1, walkthrough-observation.v1, walkthrough-result.v1 | native-project-js | Ask for the walkthrough, show each step’s expected and observed state and take every command the engineer gives. |

  @scenario:choose-guidance @providers:guide-walkthrough,native-project-js
  Scenario: Choose how much it does
    Given the engineer hasn’t asked for any help yet
    When they ask the walkthrough agent to teach them
    Then the code workspace lists every step it would take and makes none

  @scenario:approve-scope @providers:native-project-js,guide-walkthrough
  Scenario: Approve what it may press
    Given a list says what the walkthrough may do and never does
    When the engineer approves that list
    Then the code workspace lets the walkthrough agent press those controls and no others

  @scenario:teach-step @providers:native-project-js
  Scenario: Make a step yourself
    Given teaching means the engineer does the work
    When the engineer makes the step it names
    Then the code workspace marks that step as theirs

  @scenario:watch-step @providers:walk-page,native-project-js
  Scenario: Watch it type
    Given they can hand the work over at any point
    When the page walker makes the next step in the page’s own controls
    Then the code workspace shows the expected result beside the real one

  @scenario:pause-walkthrough @providers:native-project-js
  Scenario: Pause it
    Given nothing stops the page walker between steps
    When the engineer pauses it
    Then the code workspace waits before the next step

  @scenario:cancel-walkthrough @providers:native-project-js
  Scenario: Cancel it
    Given sometimes the engineer wants to stop early
    When they cancel the walkthrough
    Then the code workspace keeps every step already made

  @scenario:resume-walkthrough @providers:guide-walkthrough,native-project-js
  Scenario: Resume it
    Given some of its steps are already made
    When the walkthrough agent resumes
    Then the code workspace goes on from the first step nobody made

  @scenario:block-save @providers:walk-page,native-project-js
  Scenario: Stop before a wrong save
    Given a field drops part of what was typed into it
    When the page walker reads the field back
    Then the code workspace stops it before anything is saved

  @scenario:take-over @providers:native-project-js
  Scenario: Fix it yourself
    Given the walkthrough has stopped
    When the engineer takes over and fixes the field
    Then the code workspace saves it and marks that step as theirs

  @scenario:hand-back @providers:walk-page,native-project-js
  Scenario: Hand it back
    Given the field now holds what was expected
    When the engineer hands it back and the page walker makes the remaining steps
    Then the code workspace shows every step held and nothing live

  @scenario:walk-savings @providers:native-project-js
  Scenario: See what the walkthrough saved
    Given each step of this was recorded
    When the engineer opens the comparison
    Then the code workspace counts the work that nobody did by hand
