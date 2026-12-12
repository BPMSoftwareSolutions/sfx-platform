@capability:read-credential-uses @status:proposed-for-review
Feature: Who used a secret, and when
  As a person who keeps the platform’s secrets
  I want every use of a secret, by run, step and outcome
  So that I can tell who relied on it before I rotate or revoke it

  Answer who used a reference and when: each run, its step and its outcome, never a value.

  Background:
    Given the input read-credential-uses-request.v1
      | field     | type   | what it is                   | schema                                                                                                        |
      | reference | string | The secret, by its reference | {"type":"string","pattern":"^(vault:[a-z][a-z0-9-]*\|[A-Za-z][A-Za-z0-9_-]*)$","x-classification":"internal"} |
    When the vault answers each use it put in place
    Then it ends at one of its outcomes in read-credential-uses-result.v1
      | outcome | classification | what it means                                           | decided by |
      | READ    | success        | Each use: who, when, the run, the step and the outcome. |            |

  @scenario:read @status:proposed-for-review
  Scenario: Every use is answered
    Given a reference used by two runs
    When its uses are read
    Then it ends READ
