@capability:arrange-workspace.v1
Feature: Arrange the windows of the workspace
  As an engineer
  I want to control my views in the project editor and IDE: resize every split, change the orientation of windows and panels, and dock, tab, float, hide and maximize any window, as I do in Visual Studio Professional
  So that my tools and panels are never crowded and I can focus on any source I want at any given time.

  No view of the project is fixed: the workspace is the engineer’s. Every window stands in an arrangement of splits, each laid across or down and each part a share of its split, with tool windows docked to an edge and documents in groups of tabs. Dragging a splitter resizes the two windows beside it, and every circuit refits to its window. A split flips between across and down, each window keeping its share. Dragging a window’s tab shows the dock guides: a guide on an edge docks it there, the centre guide tabs it with the window under it, and a drop anywhere else floats it over the workspace, where it is moved and sized freely. A document moves to a new vertical or horizontal group, so two sources stand side by side, each in colour. Each mode opens with the Explorer and the Inspector folded to tabs on their edges, the work in view. A folded window slides out beside the work when a step has something for it or its tab is pressed, the other windows giving way so nothing is covered, and folds again when the work moves on. Pinned, it stays where it is put, and unpinned, it folds again. A window hidden comes back from the Window menu to the group it left. Any window maximizes to the whole workspace, still live, and restoring puts every window back. The engineer saves the arrangement under a name, and the layout keeper keeps it by digest with the engineer’s settings. Applying it, from the Window menu or by its key, places every window where it was saved, and resetting puts back the default. Each mode keeps an arrangement of its own, as Visual Studio keeps one for editing and one for debugging. Nothing is refused but an arrangement that would give a window less than its least size or name a window the workspace doesn’t have.

  Background:
    Given the input workspace-layout-request.v1
      | field   | type   | what it is                                                                           | schema                                                            |
      | project | string | The project whose workspace it arranges, as identity issues it.                      | {"type":"string","pattern":"^[A-Za-z0-9-]{1,80}$","maxLength":80} |
      | mode    | string | Which mode of the workspace it arranges: building, editing code or the assembly.     | {"type":"string","enum":["build","code","assembly"]}              |
      | layout  | string | The arrangement it opens on: the layout the engineer kept, by its digest in storage. | {"type":"string","pattern":"^sha256:[0-9a-f]{64}$"}               |
    When Arrange the windows of the workspace: resize and flip every split, dock, tab, float, hide and maximize every window, and keep each layout the engineer names by digest to apply again.
    Then it ends at one of its outcomes in workspace-layout-result.v1
      | outcome    | classification | what it means                                                                                                                                              | decided by                     |
      | ARRANGED   | success        | Every window stands where the arrangement puts it, none under its least size, and every layout kept is named by digest.                                    | arrange.status is "ARRANGED"   |
      | UNARRANGED | failure        | The arrangement gave a window less than its least size or named a window the workspace doesn’t have. Name which, and keep the arrangement as it last held. | arrange.status is "UNARRANGED" |
    And it calls its providers
      | step    | provider              | kind       | takes                                            | spec                  | what it is asked for                                                                                                                                                                             |
      | arrange | workspace-layout-js   | module     | workspace-layout-request.v1, workspace-layout.v1 | workspace-layout-js   | Lay out every window from the arrangement: splits across or down, tool windows docked, groups of tabs, floating and auto-hidden windows and the one maximized, each circuit refit to its window. |
      | keep    | keep-workspace-layout | capability | workspace-arrangement.v1                         | keep-workspace-layout | Keep each layout the engineer names, by digest with the engineer’s settings, and hand back the one asked for.                                                                                    |

  @scenario:slide-inspector @providers:workspace-layout-js
  Scenario: The Inspector slides out for a record
    Given the Inspector is folded at the right edge
    When the engineer presses a part of the circuit
    Then the workspace slides the Inspector out beside the work with the part's record, covering nothing

  @scenario:fold-again @providers:workspace-layout-js
  Scenario: A slid-out window folds when the work moves on
    Given a part's record has slid the Inspector out
    When the engineer presses the part again
    Then the workspace folds the Inspector back to its edge

  @scenario:slide-explorer @providers:workspace-layout-js
  Scenario: The Explorer slides out to reveal a path
    Given the Explorer is folded at the left edge
    When the engineer opens the feature's editor tab
    Then the workspace slides the Explorer out beside the work with the feature's file lit, covering nothing

  @scenario:pin-open @providers:workspace-layout-js
  Scenario: Pin the tool windows open
    Given both the Explorer and the Inspector are folded at their edges
    When the engineer slides each out and pins it
    Then the workspace docks both where they folded from, to stay as the work moves on

  @scenario:dock-window @providers:workspace-layout-js
  Scenario: Dock a window on another edge
    Given the Inspector is docked at the right
    When the engineer drags its tab onto the bottom dock guide
    Then the workspace docks the Inspector along the bottom

  @scenario:tab-windows @providers:workspace-layout-js
  Scenario: Tab two windows together
    Given SEJ changes and the Inspector stand in groups of their own
    When the engineer drops the Inspector on the centre guide of SEJ changes
    Then the workspace tabs the two windows in one group

  @scenario:hide-window @providers:workspace-layout-js
  Scenario: Hide a window and bring it back
    Given the Inspector is tabbed with SEJ changes
    When the engineer hides it and picks it again in the Window menu
    Then the workspace puts the Inspector back in the same group

  @scenario:flip-split @providers:workspace-layout-js
  Scenario: Change the orientation of a split
    Given their split lays the circuit view beside the project editor
    When the engineer flips the split
    Then the workspace puts the circuit view above the project editor, each keeping its share

  @scenario:resize-split @providers:workspace-layout-js
  Scenario: Resize a split
    Given the circuit view and the project editor share a split
    When the engineer drags the splitter between them
    Then the workspace gives each window its new share and refits the circuit to its window

  @scenario:auto-hide @providers:workspace-layout-js
  Scenario: Auto hide a tool window
    Given the Explorer is pinned open beside the editors
    When the engineer unpins it
    Then the workspace folds it to a tab on its edge that slides out when pressed

  @scenario:split-editor @providers:workspace-layout-js
  Scenario: Open two sources side by side
    Given both the feature and its SEJ are open as tabs in the project editor
    When the engineer moves the feature to a new vertical group
    Then the workspace puts the two sources side by side, each in colour

  @scenario:float-window @providers:workspace-layout-js
  Scenario: Float a window over the workspace
    Given every dock guide shows while the tab of the Inspector is dragged
    When the engineer drops it away from the guides
    Then the workspace floats it over the windows, moved and sized freely

  @scenario:maximize-window @providers:workspace-layout-js
  Scenario: Maximize a window to focus on it
    Given the project editor shares the workspace with the other windows
    When the engineer maximizes it with Shift Alt Enter
    Then the workspace gives it the whole view, and restoring puts every window back

  @scenario:save-layout @providers:workspace-layout-js,keep-workspace-layout
  Scenario: Save the window layout
    Given every window stands where the engineer put it
    When the engineer saves the arrangement of the workspace under a name
    Then the layout keeper keeps it by digest under the Window menu

  @scenario:reset-layout @providers:workspace-layout-js
  Scenario: Reset the window layout
    Given the arrangement is kept under its name
    When the engineer resets the window layout
    Then the workspace puts every window back where the default has it, tool windows folded

  @scenario:apply-layout @providers:keep-workspace-layout,workspace-layout-js
  Scenario: Apply a saved layout by its key
    Given every window stands where the default has it
    When the engineer presses the key of the saved layout
    Then the layout keeper hands it back and the workspace places every window as saved

  @scenario:arrange-savings @providers:workspace-layout-js
  Scenario: See what arranging saved
    Given each arrangement was kept as it was made
    When the engineer opens the comparison
    Then the workspace counts the windows it placed and the circuits it refit by rule
