@capability:keep-public-file
Feature: Keep one fetched file in the estate
  As an engineer
  I want the file one run fetched from Python's package registry kept in the estate
  So that a library is declared from exactly the bytes its author released.

  Fetching and keeping are two runs, so a fetched file is kept without being fetched again.
  Its SHA-256 and size are worked out again from the bytes that run holds.
  It is kept only when they are the published ones.
  It is kept as base64 text, under the digest of that text.

  Background:
    Given the input keep-public-file-request.v1
      | field  | type    | what it is                                   | schema |
      | run    | string  | The run of fetch-public-file that fetched it. | {"type":"string","pattern":"^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$"} |
      | sha256 | string  | The SHA-256 the registry publishes for it.   | {"type":"string","pattern":"^[0-9a-f]{64}$"} |
      | size   | integer | Its published size in bytes.                 | {"type":"integer","minimum":1,"maximum":2065953} |
      | kind   | string  | The kind the estate keeps it under.          | {"type":"string","pattern":"^[a-z0-9][-a-z0-9.:]{0,79}$"} |
    When I ask for the file to be kept
    Then it ends at one of its outcomes in keep-public-file-result.v1
      | outcome   | classification | what it means                                                                                | decided by |
      | KEPT      | success        | The estate holds the file. I see its digest, and whether it was written now or held already. | answer.status is "KEPT" |
      | DIFFERENT | failure        | The run holds no file with that SHA-256 and size. Nothing was kept.                     | answer.status is "DIFFERENT" |
    And it calls its providers
      | step    | provider                             | kind       | takes                         | spec                                 | what it is asked for |
      | fetched | sql-database-reader                  | capability | dataSource, statement, resultColumn, input | sql-database-reader | Read the file that run of fetch-public-file holds, and work out its SHA-256 and size from its bytes. |
      | checked | sda-authority-transformation-port.v1 | platform   | sha256, size, kind, fetched   | sda-authority-transformation-port.v1 | Answer MATCHED with the change that keeps the text when the SHA-256 and size are the published ones. Otherwise answer DIFFERENT. |
      | kept    | apply-declared-change                | capability | contractId, changeKind, payload | apply-declared-change              | Only when checked.status is "MATCHED", keep the text under its kind. |
      | answer  | sda-authority-transformation-port.v1 | platform   | run, sha256, size, kind, kept | sda-authority-transformation-port.v1 | Answer KEPT with the digest and length the estate holds the text by, and whether it was written now. Answer DIFFERENT when nothing was kept. |

  @scenario:keep-first @providers:sql-database-reader,sda-authority-transformation-port.v1,apply-declared-change
  Scenario: Keep a file the estate does not hold
    Given a run fetched the file, and I give the SHA-256 and size the registry publishes
    When I ask for it to be kept
    Then I see KEPT with the digest and length the estate holds it by
    And I see that it was written now

    Examples: the fixtures that prove it
      | fixture      |
      | A first keep |

  @scenario:keep-again @providers:sql-database-reader,sda-authority-transformation-port.v1,apply-declared-change
  Scenario: Keep the same file again
    Given the estate already holds the file under the same kind
    When I ask for it to be kept again
    Then I see KEPT with the same digest
    And I see that nothing was written again

    Examples: the fixtures that prove it
      | fixture             |
      | The same file again |

  @scenario:different-file @providers:sql-database-reader,sda-authority-transformation-port.v1
  Scenario: Keep nothing when the run holds another file
    Given the run holds a file with another SHA-256 or size, or no file
    When I ask for it to be kept
    Then I see DIFFERENT with no digest
    And the estate is not asked to keep anything

    Examples: the fixtures that prove it
      | fixture                    |
      | The run holds another file |
