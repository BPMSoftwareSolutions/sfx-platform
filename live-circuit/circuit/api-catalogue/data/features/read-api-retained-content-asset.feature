@capability:read-api-retained-content-asset @status:built
Feature: A retained page's listed dependency bytes are returned to the caller who may read it
  As a person signed in
  I want the exact dependency bytes a retained page lists
  So that a path or a digest alone grants no access

  Reauthorize the original page and its pinned manifest; return only the exact listed dependency bytes. A path or digest alone grants no access. Query path carries nested directories through hosted ingress.

  Background:
    Given the input read-api-retained-content-asset-request.v1
      | field | type | what it is | schema |
    When the original page and its pinned manifest are reauthorized, and only the listed bytes projected
    Then it ends at one of its outcomes in read-api-retained-content-asset-result.v1
      | outcome  | classification | what it means | decided by |
      | RETURNED | success        |               |            |
    And it calls its providers
      | step            | provider                                   | kind       | takes | spec                          | what it is asked for |
      | prepare         | sfx-api-content-selection-port.v1          | platform   |       |                               |                      |
      | source          | generic-capability-invocation              | capability |       | generic-capability-invocation |                      |
      | receipts        | sfx-api-content-receipts-port.v1           | platform   |       |                               |                      |
      | receipt-source  | generic-capability-invocation              | capability |       | generic-capability-invocation |                      |
      | retained        | sfx-api-content-retained-reference-port.v1 | platform   |       |                               |                      |
      | retained-source | generic-capability-invocation              | capability |       | generic-capability-invocation |                      |
      | project         | sfx-api-content-projection-port.v1         | platform   |       |                               |                      |

  @scenario:returned
  Scenario: The listed bytes are returned
    Given a retained page the caller may read
    When its listed dependency is asked for
    Then it ends RETURNED
