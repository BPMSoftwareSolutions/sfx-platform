@capability:store-engineering-credential @status:proposed-for-review
Feature: A person seals a secret in the vault under its reference
  As a person who keeps the platform’s secrets
  I want a value typed once and sealed under its reference
  So that every capability granted it can use it, and nothing can read it back

  Seal a value in the host’s vault under its reference; the sealed vault and its keyring survive restarts, and the store is proven by its receipt, never by reading the plaintext.

  Background:
    Given the input store-engineering-credential-request.v1
      | field     | type   | what it is                                                                | schema                                                                                                        |
      | reference | string | The secret, by its reference                                              | {"type":"string","pattern":"^(vault:[a-z][a-z0-9-]*\|[A-Za-z][A-Za-z0-9_-]*)$","x-classification":"internal"} |
      | value     | string | The secret itself: sent once by a person, sealed, and never answered back | {"type":"string","minLength":1,"writeOnly":true,"x-classification":"internal"}                                |
      | ifMatch   | string | The ETag the writer read; a stale one is refused                          | {"type":"string","x-classification":"internal"}                                                               |
    When the value is sealed under its reference and the receipt names the reference, its version and its ETag
    Then it ends at one of its outcomes in engineering-credential-receipt.v1
      | outcome | classification | what it means                                                                       | decided by |
      | STORED  | success        | Sealed: the receipt names the reference, its version and its ETag.                  |            |
      | STALE   | failure        | The ETag it carried is stale: refused with 412, and the newer value still resolves. |            |

  @scenario:stored @status:proposed-for-review
  Scenario: A value is sealed and survives a restart
    Given a probe entry with a non-secret value
    When it is stored and the host restarts
    Then the entry still opens
    And it ends STORED

  @scenario:stale @status:proposed-for-review
  Scenario: A stale writer is refused
    Given two writers that read the same ETag
    When the second stores with the stale one
    Then it is refused with 412
    And it ends STALE
