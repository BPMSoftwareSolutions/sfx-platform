@capability:revoke-credential @status:proposed-for-review
Feature: A secret is revoked, and what relied on it is named
  As a person who keeps the platform’s secrets
  I want a secret that opens for nothing
  So that a leaked value stops working at once

  Revoke a reference so it opens for nothing, and answer everything that relied on it.

  Background:
    Given the input revoke-credential-request.v1
      | field     | type   | what it is                                       | schema                                                                                                        |
      | reference | string | The secret, by its reference                     | {"type":"string","pattern":"^(vault:[a-z][a-z0-9-]*\|[A-Za-z][A-Za-z0-9_-]*)$","x-classification":"internal"} |
      | ifMatch   | string | The ETag the writer read; a stale one is refused | {"type":"string","x-classification":"internal"}                                                               |
    When the reference is revoked and what relied on it is answered
    Then it ends at one of its outcomes in revoke-credential-result.v1
      | outcome | classification | what it means                                            | decided by |
      | REVOKED | success        | It opens for nothing, and what relied on it is answered. |            |

  @scenario:revoked @status:proposed-for-review
  Scenario: A revoked secret opens for nothing
    Given a sealed reference a capability relies on
    When it is revoked
    Then its next use is refused at the exchange
    And it ends REVOKED
