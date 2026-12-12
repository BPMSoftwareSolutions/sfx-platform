@capability:read-api-content-library
Feature: Read api content library
  As caller
  I want Read the authenticated principal's bounded owned HTML addresses and successful root producer receipts without a run admission. Report partial coverage while nested producer receipt inventory remains incomplete. Library summaries do not claim a dependency inspection.
  So that Read the authenticated principal's bounded owned HTML addresses and successful root producer receipts without a run admission. Report partial coverage while nested producer receipt inventory remains incomplete. Library summaries do not claim a dependency inspection.

  Background:
    Given the input read-api-content-library-request.v1
      | field | type | what it is | schema |
    When Read the authenticated principal's bounded owned HTML addresses and successful root producer receipts without a run admission. Report partial coverage while nested producer receipt inventory remains incomplete. Library summaries do not claim a dependency inspection.
    Then it ends at one of its outcomes in read-api-content-library-result.v1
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
