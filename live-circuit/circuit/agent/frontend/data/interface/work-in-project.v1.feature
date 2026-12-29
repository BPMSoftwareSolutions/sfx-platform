@capability:work-in-project.v1
Feature: Keep my place while I work in a project
  As an engineer
  I want a project to stay where I left it and to say what each press waits for
  So that I always know what I am looking at, and nothing runs that I didn't ask for.

  Project code opens a project at its address. This device keeps how its windows stand. The catalogue decides which commands a press can use.

  Background:
    Given the input project-place-request.v1
      | field   | type   | what it is                                                            | schema                                                |
      | project | string | The project the address names; null for the list of projects.         | {"type":["string","null"],"maxLength":120}            |
      | view    | string | The view the address names; null for the project's first view.        | {"type":["string","null"],"maxLength":40}             |
      | press   | string | What the engineer pressed; null when the project is only opened.      | {"type":["string","null"],"maxLength":300}            |
    When Keep my place while I work in a project: open what the address names, keep how it stands, and say what a press waits for.
    Then it ends at one of its outcomes in project-place.v1
      | outcome | classification | what it means                                                                                         | decided by |
      | SHOWN   | success        | The project stands in the view asked for, with its windows where they were left.                      | show.status is "SHOWN" |
      | UNREAD  | failure        | A read was refused, went unanswered or broke its contract. Name the code where the answer would stand. | show.status is "UNREAD" |
      | WAITING | failure        | The catalogue doesn't publish a command the press needs. Name the command, and start nothing.         | show.status is "WAITING" |
      | DIFFERS | failure        | The catalogue answered something other than what the page expected. Show both, and keep the project.  | show.status is "DIFFERS" |
      | UNOPENED | failure       | The project was read and its workspace could not be drawn. Say why, and offer to open it again.       | show.status is "UNOPENED" |
    And it calls its providers
      | step    | provider              | kind            | takes                    | spec                          | what it is asked for                                                      |
      | show    | ide-js                | module          | project-place-request.v1 | ide-js                        | Draw the project in the view asked for, and say what a press waits for.   |
      | arrange | workspace-layout-js   | module          | project-place-request.v1 | workspace-layout-js           | Put each window and panel where it was left.                              |
      | read    | read-agent-project    | capability      | project-place-request.v1 | read-agent-project            | Read the project's files as they were last kept.                          |
      | listed  | host-catalog-index    | platform        | project-place-request.v1 | /workspace/host-catalog/index | List the commands the catalogue publishes. Reading starts none of them.   |

  @scenario:open-address @providers:ide-js,read-agent-project
  Scenario: Open a project at its address
    Given the engineer has the address of a project
    When the engineer opens it
    Then the app's bars stand before anything is read
    And the project opens in the view the address names
    And opening it starts no run

  @scenario:name-unread @providers:ide-js,read-agent-project
  Scenario: See why something could not be read
    Given the API refuses a read, doesn't answer or answers what its contract doesn't allow
    When the page would show the answer
    Then it names the code instead
    And it never shows an answer that breaks its contract

  @scenario:workspace-unopened @providers:ide-js,read-agent-project
  Scenario: See why a project's workspace couldn't be opened
    Given the project was read and its workspace could not be drawn
    When the page would show the workspace
    Then it says this project's workspace couldn't be opened, and why
    And it says what was saved in the project is safe
    And it says how many files have changes that aren't saved yet, and that they are still kept on this device
    And when this device had no room for them, it says they are kept only while this page stays open
    And pressing Try again reads the project and opens its workspace again
    And nothing runs

  @scenario:walk-back @providers:ide-js
  Scenario: Go back to the view I came from
    Given the engineer moved from one view of a project to another
    When the engineer presses Back in the browser
    Then the earlier view opens on the project as it stands
    And nothing runs

  @scenario:change-theme @providers:ide-js
  Scenario: Change the theme without losing my place
    Given the engineer is editing a project or using its running application
    When the engineer chooses the Dark or Light theme
    Then the project is drawn in that theme
    And the edits, the selection and the running application stay as they were
    And nothing runs and nothing is saved

  @scenario:keep-arrangement @providers:workspace-layout-js
  Scenario: Find the windows where I left them
    Given the engineer arranged the windows of a project
    When the engineer opens a project again on this device
    Then every window stands where it was left

  @scenario:resize-panels @providers:workspace-layout-js
  Scenario: Resize the panels inside a window
    Given a window holds panels side by side
    When the engineer drags the line between them
    Then each panel takes its new size
    And it keeps that size when the engineer returns on this device

  @scenario:agent-window @providers:workspace-layout-js
  Scenario: Open and close the agent from the shell
    Given a project is open in the workspace
    When the engineer presses Agent in the shell
    Then the agent's window joins the workspace where the layout keeps it
    And a project in Build shows its Inspector there instead
    And pressing Agent again takes the window away and keeps what was said

  @scenario:wait-for-command @providers:ide-js,host-catalog-index
  Scenario: Wait for a command that isn't published
    Given the catalogue doesn't publish a command a press needs
    When the engineer presses it
    Then the project names the missing command and starts nothing
    And the same press works once the command is published

  @scenario:answer-differs @providers:ide-js
  Scenario: See an answer that differs from the one expected
    Given the page worked out what a press should answer
    When the catalogue's capability answers something else
    Then the project shows the observed answer beside the expected one, each with its contract
    And the project stays as it was before the press
