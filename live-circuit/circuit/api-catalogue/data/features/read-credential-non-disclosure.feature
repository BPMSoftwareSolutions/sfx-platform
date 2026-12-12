@capability:read-credential-non-disclosure @status:proposed-for-review
Feature: Whether a secret is stored, its version and when, never its value
  As a capability, an agent or a person
  I want to know whether a reference resolves
  So that I can check a secret without anyone reading it

  Answer whether a reference is stored, its version and when; a request for the value is refused with CREDENTIAL_VALUE_NOT_DISCLOSED.

  Background:
    Given the input read-credential-non-disclosure-request.v1
      | field     | type   | what it is                   | schema                                                                                                        |
      | reference | string | The secret, by its reference | {"type":"string","pattern":"^(vault:[a-z][a-z0-9-]*\|[A-Za-z][A-Za-z0-9_-]*)$","x-classification":"internal"} |
    When the vault answers what is known of the reference and never its value
    Then it ends at one of its outcomes in read-credential-non-disclosure-result.v1
      | outcome                        | classification | what it means                                   | decided by |
      | STORED                         | success        | It is stored: its version, its ETag and when.   |            |
      | NOT_STORED                     | success        | The vault holds no such reference.              |            |
      | CREDENTIAL_VALUE_NOT_DISCLOSED | failure        | The value was asked for, and is never answered. |            |

  @scenario:stored @status:proposed-for-review
  Scenario: A stored reference is answered without its value
    Given a sealed reference
    When it is read
    Then its version and dates come back
    And it ends STORED

  @scenario:refused @status:proposed-for-review
  Scenario: A request for the value is refused
    Given an agent that asks for the value
    When it is read
    Then it ends CREDENTIAL_VALUE_NOT_DISCLOSED
