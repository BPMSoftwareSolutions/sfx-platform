@capability:read-api-estate-scopes
Feature: Read api estate scopes
  As caller
  I want the topology reader reads the selected estate's identity and scope
  So that The estates the caller may open in Estate (the selected estate when its scope is readable), with how their retained and live activity are read. The legacy circuit host derived this from an admitted topology run; here the reader runs inside the read and no run is created.

  Background:
    Given the input read-api-estate-scopes-request.v1
      | field       | type   | what it is | schema |
      | principalId | string |            |        |
    When the topology reader reads the selected estate's identity and scope
    Then it ends at one of its outcomes in estate-scopes.v1
      | outcome  | classification | what it means | decided by |
      | RETURNED | success        |               |            |
    And it calls its providers
      | step | provider                    | kind     | takes | spec | what it is asked for |
      | read | sda-embodiment-plan-port.v1 | platform |       |      |                      |
