@capability:resolve-api-content-digest
Feature: Resolve api content digest
  As caller
  I want Resolve a digest through a principal-owned source address or the principal's successful retained producer receipt, then inspect its bytes offline. A digest or caller-supplied receipt grants no access.
  So that Resolve a digest through a principal-owned source address or the principal's successful retained producer receipt, then inspect its bytes offline. A digest or caller-supplied receipt grants no access.

  Background:
    Given the input resolve-api-content-digest-request.v1
      | field | type | what it is | schema |
    When Resolve a digest through a principal-owned source address or the principal's successful retained producer receipt, then inspect its bytes offline. A digest or caller-supplied receipt grants no access.
    Then it ends at one of its outcomes in resolve-api-content-digest-result.v1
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
