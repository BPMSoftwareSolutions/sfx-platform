@capability:fetch-public-file
Feature: Fetch one published file as bytes
  As an engineer
  I want a file that Python's package registry published to come back exactly as it is
  So that its bytes are checked and kept without being changed on the way.

  The file is read as bytes, never as text, so a binary file arrives whole.
  Its SHA-256 and size are worked out from the bytes that arrived.
  Only addresses the registry publishes files at are accepted.
  A file that can't be fetched stops the run with the reason.

  Background:
    Given the input fetch-public-file-request.v1
      | field | type   | what it is                             | schema |
      | url   | string | Where the registry publishes the file. | {"type":"string","maxLength":1000,"pattern":"^https://files[.]pythonhosted[.]org/packages/[-A-Za-z0-9._/+]+$"} |
    When I ask for the file
    Then it ends at one of its outcomes in fetch-public-file-result.v1
      | outcome | classification | what it means                                                      | decided by |
      | FETCHED | success        | The whole file came back, with its SHA-256, size and base64 text.  | answer.status is "FETCHED" |
    And it calls its providers
      | step    | provider                                 | kind     | takes        | spec                                     | what it is asked for |
      | fetched | cpython-code-fetch-public-file-v1-port.v1 | platform | url          | cpython-code-fetch-public-file-v1-port.v1 | Read the file as bytes, and give back its SHA-256, its size in bytes and its base64 text. |
      | answer  | sda-authority-transformation-port.v1     | platform | url, fetched | sda-authority-transformation-port.v1     | Answer with the address, the SHA-256, the size and the base64 text. |

  @scenario:fetch-one @providers:cpython-code-fetch-public-file-v1-port.v1,sda-authority-transformation-port.v1
  Scenario: Fetch a published file
    Given the registry publishes a file at the address
    When I ask for the file
    Then I see FETCHED with its SHA-256 and its size in bytes
    And its base64 text gives back the same bytes

    Examples: the fixtures that prove it
      | fixture          |
      | A published file |
