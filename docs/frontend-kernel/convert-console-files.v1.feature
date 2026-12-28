@capability:convert-console-files.v1
Feature: Convert the console's own files to SEJ
  As an engineer
  I want to convert the console's files by rule and see what each one still lacks
  So that a file leaves only when its circuits do what it did.

  Proposed 2026-12-28. Frontend kernel lists the console's files by folder. A conversion is read by rule and kept with its source digest. The original file stays in place; replacing it needs parity and fixtures.

  Background:
    Given the input console-file-conversion-request.v1
      | field   | type   | what it is                                                          | schema                                                       |
      | path    | string | The file to convert; null for every remaining file.                 | {"type":["string","null"],"maxLength":400}                   |
      | digest  | string | The SHA-256 of the source the engineer is looking at.               | {"type":["string","null"],"pattern":"^sha256:[0-9a-f]{64}$"} |
      | pattern | string | The unmet rule whose files to retry; null for the whole list.       | {"type":["string","null"],"maxLength":200}                   |
    When Convert the console's own files to SEJ: read each file by rule, keep its circuits with its source digest, and show what is left as code.
    Then it ends at one of its outcomes in console-file-conversion.v1
      | outcome   | classification | what it means                                                                          | decided by |
      | CONVERTED | success        | Every part of the file is SEJ, and the conversion is kept.                             |            |
      | PARTIAL   | failure        | Some of the file is left as code. List each place, and keep what was read.             |            |
      | FAILED    | failure        | No circuit was accepted. Say why, and leave any earlier conversion as it was.          |            |
      | NOT_KEPT  | failure        | The file was read and its conversion could not be saved. Say it lasts until the page closes. |      |
    And it calls its providers
      | step    | provider              | kind            | takes                               | spec                           | what it is asked for                                                        |
      | show    | frontend-kernel-js    | module          | console-file-conversion-request.v1  | agent/js/frontend.js           | List the files, their states and what each still lacks.                     |
      | read    | read-code-into-circuit | capability     | console-file-conversion-request.v1  | read-code-into-circuit         | Read the file by rule into circuits.                                        |
      | syntax  | parse-frontend-syntax | capability      | console-file-conversion-request.v1  | parse-frontend-syntax          | Read the file and the files it links to as syntax.                          |
      | keep    | keep-sej-conversion   | capability      | console-file-conversion-request.v1  | keep-sej-conversion            | Keep the conversion with the file's path and digest.                        |
      | restore | read-sej-conversion   | published reads | console-file-conversion-request.v1  | read-sej-conversion            | Read the conversion kept for a file.                                        |
      | turn    | read-agent-conversation | published reads | console-file-conversion-request.v1 | read-agent-conversation       | Read the conversation the files were read in.                               |
      | run     | node-page             | platform        | console-file-conversion-request.v1  | kernel/js/live.js              | Run the SEJ in the page.                                                    |
      | circuit | sej-editor            | module          | console-file-conversion-request.v1  | sej-editor                     | Draw the circuits and light a fixture on them.                              |

  @scenario:restore-saved @providers:frontend-kernel-js,read-sej-conversion
  Scenario: See which files are already converted
    Given the engineer kept conversions earlier
    When the engineer opens Files
    Then each file shows Converted, Partial or Source changed from its kept conversion, the open folder first
    And opening Files starts no conversion

  @scenario:open-conversation-reading @providers:frontend-kernel-js,read-agent-conversation
  Scenario: Open the files a conversation read
    Given the agent read console files in a conversation
    When the engineer opens Frontend kernel from that conversation
    Then the files show those readings, and only readings whose digests match

  @scenario:convert-file @providers:frontend-kernel-js,parse-frontend-syntax,read-code-into-circuit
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

  @scenario:convert-remaining @providers:frontend-kernel-js,parse-frontend-syntax,keep-sej-conversion
  Scenario: Convert every remaining file
    Given some files are not converted
    When the engineer presses Convert remaining to SEJ
    Then the agent skips complete files, converts the rest and keeps each one
    And the page counts the files checked, partial and failed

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
