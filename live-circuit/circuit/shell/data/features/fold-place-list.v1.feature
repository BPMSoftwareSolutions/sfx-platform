@capability:fold-place-list.v1
Feature: Fold the place's list beside the work
  As an engineer
  I want the Coding agent's list of my projects and conversations to fold away while I work in one, and slide out when I reach for it, as an auto-hidden tool window does in Visual Studio Professional
  So that the project or conversation I have open takes the whole width, and the list is one press away when I want another.

  The list is the way into the Coding agent: opened with nothing chosen, it stands open beside the rail. Once a project or conversation is open, the shell folds the list to a tab on the rail's edge and the page takes its width. Pressing the tab slides the list out beside the page with the open item lit; the page gives way, so nothing is covered. Choosing an item from it, or pressing in the page, folds it again. Pinned, the list stays open as items are opened, and unpinned, it folds again; the pin is kept on the device, across places and reloads, as the panel's width is. The list folds only on the Coding agent: every other place's sections stand as they do.

  Background:
    Given the input shell-list-request.v1
      | field  | type    | what it is                                                                    | schema                                                    |
      | place  | string  | The place whose list it lays out, as the navigation names it.                  | {"type":"string","pattern":"^[a-z][a-z0-9-]{0,40}$"}      |
      | open   | string  | The project or conversation open on the place, as identity issues it; null when none is. | {"type":["string","null"],"maxLength":120}       |
      | pinned | boolean | Whether the engineer has pinned the list open on this device.                  | {"type":"boolean"}                                        |
    When Fold the place's list beside the work: lay out the list open, folded to its tab or slid out beside the page, from what is open and whether it is pinned.
    Then it ends at one of its outcomes in shell-list-result.v1
      | outcome    | classification | what it means                                                                                                                           | decided by |
      | LAID       | success        | The list stands where the state puts it: open, folded to its tab, or slid out beside the page with the open item lit, the page never covered. |            |
      | UNREAD     | failure        | The place's list could not be read. Say so in the list's room, keep the tab, and keep the page as it is.                                |            |
    And it calls its providers
      | step | provider | kind   | takes                 | spec     | what it is asked for                                                                                                                   |
      | lay  | shell-js | module | shell-list-request.v1 | shell-js | Lay out the list beside the rail from the state: open, folded to a tab on the rail's edge, or slid out beside the page, the page giving way. |

  @scenario:list-open @providers:shell-js
  Scenario: The list stands open while nothing is chosen
    Given the engineer opens the Coding agent with no project or conversation open
    When the shell draws the place
    Then the shell stands the list open beside the rail, its projects and conversations in view

  @scenario:fold-list @providers:shell-js
  Scenario: The list folds while a project or conversation is open
    Given the list stands open beside the rail
    When the engineer opens a project from it
    Then the shell folds the list to a tab on the rail's edge, and the project takes its width

  @scenario:slide-list @providers:shell-js
  Scenario: The list slides out when the engineer reaches for it
    Given a project is open and the list is folded to its tab
    When the engineer presses the list's tab
    Then the shell slides the list out beside the page with the project lit, covering nothing

  @scenario:fold-list-again @providers:shell-js
  Scenario: A slid-out list folds when another item is chosen
    Given the list has slid out beside an open project
    When the engineer opens a conversation from it
    Then the shell folds the list back to its tab, and the conversation takes its width

  @scenario:pin-list @providers:shell-js
  Scenario: Pin the list open
    Given the list has slid out beside an open project
    When the engineer pins it
    Then the shell keeps the list open as items are opened, on this device, until it is unpinned
