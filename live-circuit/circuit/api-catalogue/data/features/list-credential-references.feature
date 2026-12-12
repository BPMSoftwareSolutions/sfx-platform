@capability:list-credential-references @status:proposed-for-review
Feature: Every reference the vault holds, never a value
  As a person who keeps the platform’s secrets
  I want every reference with its version, when and by whom it was stored
  So that I can see what the vault holds without opening any of it

  List every reference the vault holds, each with its version, ETag, when it was stored and by whom, and its scope; never a value.

  Background:
    Given the input list-credential-references-request.v1
      | field | type | what it is | schema |
    When the vault lists its references
    Then it ends at one of its outcomes in list-credential-references-result.v1
      | outcome | classification | what it means                                                  | decided by |
      | LISTED  | success        | Every reference, each with its version, ETag, dates and scope. |            |

  @scenario:listed @status:proposed-for-review
  Scenario: Every reference is listed
    Given a vault with sealed and revoked references
    When it is listed
    Then it ends LISTED
