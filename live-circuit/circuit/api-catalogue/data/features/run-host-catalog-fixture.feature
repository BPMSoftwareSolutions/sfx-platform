@capability:run-host-catalog-fixture
Feature: Run host catalog fixture
  As caller
  I want Invoke one fixture under its supplied delivery revision.
  So that Invoke one fixture under its supplied delivery revision.

  Background:
    Given the input run-host-catalog-fixture-request.v1
      | field | type | what it is | schema |
    When Invoke one fixture under its supplied delivery revision.
    Then it ends at one of its outcomes in host-catalog-fixture-result.v1
      | outcome  | classification | what it means | decided by |
      | RETURNED | success        |               |            |
    And it calls its providers
      | step   | provider                      | kind     | takes | spec | what it is asked for |
      | invoke | generic-capability-invocation | platform |       |      |                      |
