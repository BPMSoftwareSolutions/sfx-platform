@capability:grant-credential @status:proposed-for-review
Feature: A secret is granted, by reference, to what may use it
  As a person who keeps the platform’s secrets
  I want a secret granted to the providers and capabilities that may put it in place
  So that nothing else can use it

  Grant a stored secret, by its reference, to the providers and capabilities that may put it in place at their exchanges; its value is never touched.

  Background:
    Given the input grant-credential-request.v1
      | field     | type   | what it is                                              | schema                                                                                                        |
      | reference | string | The secret, by its reference                            | {"type":"string","pattern":"^(vault:[a-z][a-z0-9-]*\|[A-Za-z][A-Za-z0-9_-]*)$","x-classification":"internal"} |
      | scope     | array  | The providers and capabilities that may put it in place | {"type":"array","items":{"type":"string"},"x-classification":"internal"}                                      |
    When the scope is recorded against the reference
    Then it ends at one of its outcomes in grant-credential-result.v1
      | outcome    | classification | what it means                      | decided by |
      | GRANTED    | success        | The scope is recorded.             |            |
      | NOT_STORED | failure        | The vault holds no such reference. |            |

  @scenario:granted @status:proposed-for-review
  Scenario: A secret is granted to a capability
    Given a sealed reference and a capability that needs it
    When it is granted
    Then it ends GRANTED
