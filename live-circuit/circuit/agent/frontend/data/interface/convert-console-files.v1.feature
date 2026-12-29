@capability:convert-console-files.v1
Feature: Convert the console's own files to SEJ
  As an engineer
  I want to convert the console's files by rule and see what each one still lacks
  So that a file leaves only when its circuits do what it did.

  Frontend kernel lists the console's files by folder. A conversion is read by rule and kept with its source digest. The original file stays in place; replacing it needs parity and fixtures.

  Background:
    Given the input console-file-conversion-request.v1
      | field   | type   | what it is                                                          | schema                                                       |
      | path    | string | The file to convert; null for every remaining file.                 | {"type":["string","null"],"maxLength":400}                   |
      | digest  | string | The SHA-256 of the source the engineer is looking at.               | {"type":["string","null"],"pattern":"^sha256:[0-9a-f]{64}$"} |
      | pattern | string | The unmet rule whose files to retry; null for the whole list.       | {"type":["string","null"],"maxLength":200}                   |
    When Convert the console's own files to SEJ: read each file by rule, keep its circuits with its source digest, and show what is left as code.
    Then it ends at one of its outcomes in console-file-conversion.v1
      | outcome   | classification | what it means                                                                          | decided by |
      | CONVERTED | success        | Every part of the file is SEJ, and the conversion is kept.                             | show.status is "CONVERTED" |
      | PARTIAL   | failure        | Some of the file is left as code. List each place, and keep what was read.             | show.status is "PARTIAL" |
      | FAILED    | failure        | No circuit was accepted. Say why, and leave any earlier conversion as it was.          | show.status is "FAILED" |
      | NOT_KEPT  | failure        | The file was read and its conversion could not be saved. Say it lasts until the page closes. | show.status is "NOT_KEPT" |
    And it calls its providers
      | step    | provider              | kind            | takes                               | spec                           | what it is asked for                                                        |
      | show    | frontend-kernel-js    | module          | console-file-conversion-request.v1  | agent/js/frontend.js           | List the files, their states and what each still lacks.                     |
      | read    | read-code-into-circuit | capability     | console-file-conversion-request.v1  | read-code-into-circuit         | Read the file by rule into circuits.                                        |
      | syntax  | parse-frontend-syntax | capability      | console-file-conversion-request.v1  | parse-frontend-syntax          | Read the file and the files it links to as syntax.                          |
      | keep    | keep-sej-conversion   | capability      | console-file-conversion-request.v1  | keep-sej-conversion            | Keep the conversion with the file's path and digest.                        |
      | restore | read-sej-conversion   | capability      | console-file-conversion-request.v1  | read-sej-conversion            | Read the conversion kept for a file.                                        |
      | turn    | read-agent-conversation | capability      | console-file-conversion-request.v1 | read-agent-conversation       | Read the conversation the files were read in.                               |
      | name    | ask-model             | capability      | console-file-conversion-request.v1  | ask-model                      | Propose what each step is for, from the lines it was written from.          |
      | type | ask-system-one | capability | console-file-conversion-request.v1 | ask-system-one | Choose the type of an input the rule could not type, from the lines that use it. |
      | run     | node-page             | platform        | console-file-conversion-request.v1  | kernel/js/live.js              | Run the SEJ in the page.                                                    |
      | circuit | sej-editor            | module          | console-file-conversion-request.v1  | sej-editor                     | Draw the circuits and light a fixture on them.                              |
      | prior | run-reads | module | console-file-conversion-request.v1 | /workspace/runs/{runId}/output | Read the answer of an earlier run. Reading admits no run. |

  @scenario:restore-saved @providers:frontend-kernel-js,read-sej-conversion
  Scenario: See which files are already converted
    Given the engineer kept conversions earlier
    When the engineer opens Files
    Then each file shows Converted, Partial or Source changed from its kept conversion, the open folder first
    And opening Files starts no conversion

  @scenario:open-conversation-reading @providers:frontend-kernel-js,read-agent-conversation,run-reads
  Scenario: Open the files a conversation read
    Given the agent read console files in a conversation
    When the engineer opens Frontend kernel from that conversation
    Then the files show those readings, and only readings whose digests match

  @scenario:open-file @providers:frontend-kernel-js,read-sej-conversion
  Scenario: Open a file
    Given the engineer sees the list of files
    When the engineer opens one with the pointer or the keyboard
    Then its original code shows in colour, beside its kept conversion when it has one
    And opening it starts no conversion

  @scenario:see-release @providers:frontend-kernel-js
  Scenario: See which release the SEJ documents came from
    Given the app holds installed SEJ documents
    When the engineer opens Files
    Then the list names the app's release beside the number of documents
    And an app that can't name its release shows the number alone

  @scenario:convert-file @providers:frontend-kernel-js,parse-frontend-syntax,read-code-into-circuit,ask-system-one
  Scenario: Convert one file
    Given a file is still code
    When the engineer presses Convert to SEJ
    Then the page names each step and its run as the agent reads the file by rule
    And every place left as code is listed with its lines
    And the original file stays in place

  @scenario:keep-conversion @providers:frontend-kernel-js,keep-sej-conversion
  Scenario: Keep a conversion
    Given the agent finished reading a file
    When the catalogue confirms it kept the conversion
    Then the file says when it was kept, and opens with that conversion next time
    And one the catalogue doesn't keep says it lasts until the page closes

  @scenario:name-steps @providers:frontend-kernel-js,ask-model
  Scenario: See what each step is for
    Given every part of a file was written as SEJ
    When the conversion finishes
    Then the model proposes a name and a purpose for each step, marked Inferred
    And the SEJ stays as the rules wrote it
    And the conversion is kept even when no name is accepted

  @scenario:generate-by-rounds @providers:frontend-kernel-js,ask-model
  Scenario: Have the model complete a file's spec, round by round
    Given the engineer opens a file the agent read in a conversation
    When the engineer presses Generate SEJ for the file
    Then the page names each round's run and says whether the round passed or why it was returned for correction
    And the proposed spec shows once two replies agree
    And Stop after this round lets the round finish and starts no other
    And the installed file is unchanged

  @scenario:convert-remaining @providers:frontend-kernel-js,parse-frontend-syntax,keep-sej-conversion
  Scenario: Convert every remaining file
    Given some files are not converted
    When the engineer presses Convert remaining to SEJ
    Then the agent skips complete files, converts the rest and keeps each one
    And the page counts the files checked, partial and failed

  @scenario:convert-changed @providers:frontend-kernel-js,read-sej-conversion,parse-frontend-syntax,keep-sej-conversion
  Scenario: Convert only the files that are new or changed
    Given some files have no kept conversion, or changed after theirs was kept
    When the engineer presses Convert new and changed
    Then the agent converts only those files and keeps each one
    And a partial conversion of an unchanged file is left as it is
    And the button counts those files, and goes away when there are none

  @scenario:stop-after-current @providers:frontend-kernel-js
  Scenario: Stop a batch without losing work
    Given files are being converted
    When the engineer presses Stop after current files
    Then the files being read finish and are kept, and no other file starts

  @scenario:pause-unread @providers:frontend-kernel-js,read-sej-conversion
  Scenario: Pause when kept conversions can't be checked
    Given the catalogue stops answering
    When the page checks a file's kept conversion
    Then the batch pauses and says why, and no kept conversion is replaced

  @scenario:retry-pattern @providers:frontend-kernel-js,parse-frontend-syntax
  Scenario: Retry the files one rule left incomplete
    Given several files stopped at the same unmet rule
    When the engineer presses Retry group
    Then only those files are read again

  @scenario:learn-repair @providers:frontend-kernel-js,parse-frontend-syntax,node-page,keep-sej-conversion
  Scenario: Learn from a file that was left incomplete before
    Given an earlier reading of the same code was partial or failed
    When the engineer converts the file again and every part of it becomes SEJ
    Then the agent runs fixtures on each of its circuits
    And once they all pass, the file says what was learned and keeps it with the conversion
    And a fixture that doesn't pass teaches nothing

  @scenario:retry-learned @providers:frontend-kernel-js,parse-frontend-syntax,keep-sej-conversion
  Scenario: Retry the files a lesson matches
    Given a file taught the agent a repair, and other files stopped at the same rule
    When the engineer presses Retry learned patterns
    Then each matching file is read once more
    And a file counts as learned only when its own fixtures pass

  @scenario:learn-from-run @providers:frontend-kernel-js,node-page,keep-sej-conversion,run-reads,read-sej-conversion
  Scenario: Learn from an earlier run I name
    Given a converted file is open
    When the engineer enters an earlier run of it and presses Check fixtures and learn
    Then the agent compares the two readings and runs the circuits' fixtures, and converts nothing again
    And what it learned is saved with the conversion
    And a run of other code, or one that left nothing incomplete, says No example saved

  @scenario:light-lines @providers:frontend-kernel-js,sej-editor
  Scenario: See the lines a part of the circuit came from
    Given a converted file is open beside its circuit
    When the engineer presses a part of the circuit
    Then its lines light and come into view, and the page around them stays where it was

  @scenario:play-fixture @providers:frontend-kernel-js,node-page,sej-editor
  Scenario: Watch a fixture run on the file's circuit
    Given a file's circuit has fixtures
    When the engineer runs one
    Then each part lights as the kernel reaches it, and the result stays on the board
    And another press shows the finished run at once

  @scenario:try-live @providers:frontend-kernel-js,node-page
  Scenario: Try the file and its SEJ side by side
    Given a file has a live comparison
    When the engineer presses Try it and uses either side
    Then the original and the SEJ take the same press, each in view

  @scenario:open-document @providers:frontend-kernel-js
  Scenario: Open an installed SEJ document
    Given the console holds SEJ documents
    When the engineer opens one
    Then the page shows its circuits, or why it can't be read
    And opening it again reads it again

  @scenario:walk-history @providers:frontend-kernel-js
  Scenario: Go back to the file I was looking at
    Given the engineer opened a file from the list
    When the engineer presses Back in the browser
    Then the list opens as it was, and nothing runs
