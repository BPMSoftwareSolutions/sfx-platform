@capability:check-address
Feature: Check an email address
  As a visitor
  I want to check the format of an address
  So that I can correct it before using it.

  Background:
    Given the input check-address-request.v1
      | field | type | what it is | schema |
      | email | string | The address to check. | {"type":"string","minLength":1,"maxLength":320} |
    When I press Check address
    Then it ends at one of its outcomes in check-address-result.v1
      | outcome | classification | what it means | decided by |
      | ACCEPTED | success | The format is valid. | check.status is "VALID" |
      | CORRECT | failure | Check the format of the address. | check.status is "INVALID" |
    And it calls its providers
      | step | provider | kind | takes | spec | what it is asked for |
      | check | validate-email-address | capability | email | validate-email-address | Check the address format. |

  @scenario:accepted @providers:validate-email-address
  Scenario: Recognize a valid address
    Given I entered an email address
    When I press Check address
    Then I see the validation status

  @scenario:correct @providers:validate-email-address
  Scenario: Correct an invalid address
    Given I entered an incomplete address
    When I press Check address
    Then I see a prompt to check the format
