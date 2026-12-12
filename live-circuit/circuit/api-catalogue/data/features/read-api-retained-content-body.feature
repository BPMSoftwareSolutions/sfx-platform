@capability:read-api-retained-content-body
Feature: Read api retained content body
  As caller
  I want Reauthorize the retained digest through an owned source address or successful principal-scoped producer receipt, then return exactly the selected immutable bytes in content-bytes.v1 JSON.
  So that Reauthorize the retained digest through an owned source address or successful principal-scoped producer receipt, then return exactly the selected immutable bytes in content-bytes.v1 JSON.

  Background:
    Given the input read-api-retained-content-body-request.v1
      | field | type | what it is | schema |
    When Reauthorize the retained digest through an owned source address or successful principal-scoped producer receipt, then return exactly the selected immutable bytes in content-bytes.v1 JSON.
    Then it ends at one of its outcomes in read-api-retained-content-body-result.v1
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
