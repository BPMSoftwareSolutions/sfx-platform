@capability:rotate-credential @status:proposed-for-review
Feature: A secret gets a new value under the same reference
  As a person who keeps the platform’s secrets
  I want a new value under the same reference
  So that nothing that uses it has to change

  Seal a new value under the same reference, carrying the ETag the writer read; a stale write is refused with 412 and the newer value still resolves.

  Background:
    Given the input rotate-credential-request.v1
      | field     | type   | what it is                                                                | schema                                                                                                        |
      | reference | string | The secret, by its reference                                              | {"type":"string","pattern":"^(vault:[a-z][a-z0-9-]*\|[A-Za-z][A-Za-z0-9_-]*)$","x-classification":"internal"} |
      | value     | string | The secret itself: sent once by a person, sealed, and never answered back | {"type":"string","minLength":1,"writeOnly":true,"x-classification":"internal"}                                |
      | ifMatch   | string | The ETag the writer read; a stale one is refused                          | {"type":"string","x-classification":"internal"}                                                               |
    When the new value is sealed and the version moves on
    Then it ends at one of its outcomes in rotate-credential-result.v1
      | outcome | classification | what it means                                         | decided by |
      | ROTATED | success        | Sealed under the same reference, as its next version. |            |
      | STALE   | failure        | The ETag it carried is stale: refused with 412.       |            |

  @scenario:rotated @status:proposed-for-review
  Scenario: A value is rotated
    Given a sealed reference and its ETag
    When a new value is sealed
    Then the version moves on and the reference doesn’t
    And it ends ROTATED
