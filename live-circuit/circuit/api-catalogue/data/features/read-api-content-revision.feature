@capability:read-api-content-revision
Feature: Read api content revision
  As caller
  I want Read one authorized immutable source revision and inspect its original UTF-8 HTML without execution. Missing dependencies remain explicit.
  So that Read one authorized immutable source revision and inspect its original UTF-8 HTML without execution. Missing dependencies remain explicit.

  Background:
    Given the input read-api-content-revision-request.v1
      | field | type | what it is | schema |
    When Read one authorized immutable source revision and inspect its original UTF-8 HTML without execution. Missing dependencies remain explicit.
    Then it ends at one of its outcomes in read-api-content-revision-result.v1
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
