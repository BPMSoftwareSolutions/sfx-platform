@capability:edit-without-workspace.v1
Feature: Keep working on a project when its workspace can't open
  As an engineer
  I want to edit, run and save a project whose workspace could not be drawn
  So that one failure doesn't keep me from my files.

  Project code opens every project in its workspace. This editor takes its place only when the project was read and its workspace could not be drawn.

  Background:
    Given the input project-editor-request.v1
      | field   | type   | what it is                                                      | schema                                      |
      | project | string | The project that was read.                                      | {"type":"string","minLength":1,"maxLength":120} |
      | file    | string | The file the engineer is working on; null before there is one.  | {"type":["string","null"],"maxLength":400}  |
      | press   | string | What the engineer pressed; null when a file is only edited.     | {"type":["string","null"],"maxLength":300}  |
    When Keep working on a project when its workspace can't open: show its files, keep each edit, and run the draft in the preview.
    Then it ends at one of its outcomes in project-editor.v1
      | outcome   | classification | what it means                                                                             | decided by |
      | SHOWN     | success        | The files, the circuit and the preview show the draft as it stands.                       | show.status is "SHOWN" |
      | NOT_READ  | failure        | The draft could not be read into circuits. Say why, and run nothing.                      | show.status is "NOT_READ" |
      | STOPPED   | failure        | The running page stopped. Say so, and offer the run again.                                | show.status is "STOPPED" |
      | NOT_SAVED | failure        | An edit or a drawing was not saved. Say so, and keep it here.                             | show.status is "NOT_SAVED" |
    And it calls its providers
      | step   | provider                      | kind            | takes                     | spec                          | what it is asked for                                             |
      | show   | ide-js                        | module          | project-editor-request.v1 | ide-js                        | Draw the files, the circuit, the preview and the playback.       |
      | saved  | read-agent-project            | published reads | project-editor-request.v1 | read-agent-project            | Read the files and drawings as they were last kept.              |
      | keep   | send-agent-message            | capability      | project-editor-request.v1 | send-agent-message            | Keep each edit and each drawing with the project.                |
      | syntax | parse-frontend-syntax         | capability      | project-editor-request.v1 | parse-frontend-syntax         | Read the draft's files by rule into circuits.                    |
      | run    | node-page                     | platform        | project-editor-request.v1 | kernel/js/live.js             | Run the draft's SEJ in the preview.                              |
      | import | read-public-source-repository | capability      | project-editor-request.v1 | read-public-source-repository | Read a public repository at its commit into another project.     |

  @scenario:open-editor @providers:ide-js,read-agent-project
  Scenario: Open a project whose workspace could not be drawn
    Given the project was read and its workspace could not be drawn
    When the page shows the project
    Then Files lists every file the project keeps, and the one it starts from is open to edit
    And opening it starts no run

  @scenario:edit-file @providers:ide-js,send-agent-message
  Scenario: Edit a file
    Given a file is open in the editor
    When the engineer changes it and leaves the file or presses Ctrl S
    Then the change is kept on this device and sent to the project
    And Files says Saved once the project keeps it, or offers Keep now while it doesn't

  @scenario:add-files @providers:ide-js,send-agent-message
  Scenario: Add my own files
    Given the engineer has JavaScript or TypeScript files on this computer
    When the engineer picks or drops the files or a folder
    Then Files adds each one the project takes, a folder's files in their places
    And it says how many it added and names what it left out

  @scenario:import-another @providers:ide-js,read-public-source-repository
  Scenario: Start another project from GitHub
    Given the engineer pressed GitHub beside the files
    When the engineer enters a repository's address and presses Import and run
    Then the repository opens as a project of its own at its commit
    And the project the engineer came from stays as it was

  @scenario:run-draft @providers:ide-js,parse-frontend-syntax,node-page
  Scenario: Run the draft
    Given the draft has not been read since it changed
    When the engineer presses Run preview
    Then its files are read by rule into circuits and the preview runs them
    And a draft that can't be read says why, and nothing runs

  @scenario:use-preview @providers:ide-js,node-page
  Scenario: Use the running page
    Given the preview is running the draft
    When the engineer presses something in it
    Then the circuit that ran shows, with the line it came from
    And a file being typed in stays open

  @scenario:preview-stopped @providers:ide-js,node-page
  Scenario: Know when the running page stopped
    Given the preview is opening or running
    When its page fails or doesn't open in time
    Then the preview says The page stopped
    And the files and the edits stay as they were

  @scenario:play-run @providers:ide-js
  Scenario: Play a run step by step
    Given the draft has run
    When the engineer presses Play, steps back or on, or moves the slider
    Then the circuit and the preview show the run at that step
    And pressing anything else stops it there

  @scenario:zoom-board @providers:ide-js
  Scenario: Zoom the project's circuit
    Given the board shows a circuit
    When the engineer presses Zoom in, Zoom out or Fit
    Then the circuit changes size, and a run that is playing goes on

  @scenario:download-sej @providers:ide-js
  Scenario: Download the SEJ on the board
    Given the board shows the draft's circuits
    When the engineer presses Download SEJ
    Then the file holds every circuit the board shows, or the one the engineer chose
    And downloading asks the API for nothing

  @scenario:save-drawing @providers:ide-js,node-page,send-agent-message,read-agent-project
  Scenario: Save a drawing by name
    Given the running page makes drawings
    When the engineer names the drawing and presses Save drawing
    Then the page says Saved once the drawing reads back as it was drawn
    And a name already used is replaced only when the engineer presses Save drawing again
    And one that can't be saved says why, and the canvas stays open

  @scenario:open-drawing @providers:ide-js,node-page,read-agent-project
  Scenario: Open a saved drawing
    Given the project keeps drawings
    When the engineer chooses one and presses Open drawing
    Then the running page shows it as it was saved
    And unsaved changes are discarded only when the engineer presses Open drawing again
