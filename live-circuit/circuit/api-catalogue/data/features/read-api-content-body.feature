@capability:read-api-content-body
Feature: Read api content body
  As caller
  I want Reauthorize an exact owned source revision and return its verified bytes in content-bytes.v1 JSON. Executable HTML is never served on the privileged API origin.
  So that Reauthorize an exact owned source revision and return its verified bytes in content-bytes.v1 JSON. Executable HTML is never served on the privileged API origin.

  Background:
    Given the input read-api-content-body-request.v1
      | field | type | what it is | schema |
    When Reauthorize an exact owned source revision and return its verified bytes in content-bytes.v1 JSON. Executable HTML is never served on the privileged API origin.
    Then it ends at one of its outcomes in read-api-content-body-result.v1
      | outcome  | classification | what it means | decided by |
      | RETURNED | success        |               |            |
    And it calls its providers
      | step            | provider                                   | kind       | takes | spec | what it is asked for |
      | prepare         | sfx-api-content-selection-port.v1          | platform   |       |      |                      |
      | source          | read-owned-html-source                     | capability |       |      |                      |
      | receipts        | sfx-api-content-receipts-port.v1           | platform   |       |      |                      |
      | receipt-source  | read-principal-html-receipts               | capability |       |      |                      |
      | retained        | sfx-api-content-retained-reference-port.v1 | platform   |       |      |                      |
      | retained-source | read-retained-artifact                     | capability |       |      |                      |
      | project         | sfx-api-content-projection-port.v1         | platform   |       |      |                      |
