@capability:read-api-content-asset
Feature: Read api content asset
  As caller
  I want Reauthorize the original page and its pinned manifest; return only the exact listed dependency bytes. A path or digest alone grants no access. Query path carries nested directories through hosted ingress.
  So that Reauthorize the original page and its pinned manifest; return only the exact listed dependency bytes. A path or digest alone grants no access. Query path carries nested directories through hosted ingress.

  Background:
    Given the input read-api-content-asset-request.v1
      | field | type | what it is | schema |
    When Reauthorize the original page and its pinned manifest; return only the exact listed dependency bytes. A path or digest alone grants no access. Query path carries nested directories through hosted ingress.
    Then it ends at one of its outcomes in read-api-content-asset-result.v1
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
