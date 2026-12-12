@capability:read-ontology-declaration
Feature: Read ontology declaration
  As caller
  I want Read one estate declaration in full for an ontology maintenance screen, as the estate details read answers it.
  So that One estate declaration read in full for the ontology maintenance screens: the estate details read (read-capability-details) as it answers, every set included, through the host catalog's read-ontology-declaration.

  Background:
    Given the input read-ontology-declaration-request.v1
      | field        | type   | what it is | schema |
      | capabilityId | string |            |        |
    When Read one estate declaration in full for an ontology maintenance screen, as the estate details read answers it.
    Then it ends at one of its outcomes in capability-details.v1
      | outcome  | classification | what it means | decided by |
      | RETURNED | success        |               |            |
    And it calls its providers
      | step | provider                | kind       | takes | spec | what it is asked for |
      | read | read-capability-details | capability |       |      |                      |
