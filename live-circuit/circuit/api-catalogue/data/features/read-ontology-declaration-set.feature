@capability:read-ontology-declaration-set
Feature: Read ontology declaration set
  As caller
  I want Read a page of up to 8 estate declarations in one run for the ontology maintenance screens, each as the estate details read answers it, or its refusal.
  So that Read a page of up to 8 estate declarations in one run for the ontology maintenance screens, each as the estate details read answers it, or its refusal.

  Background:
    Given the input read-ontology-declaration-set-request.v1
      | field         | type   | what it is | schema |
      | capabilityIds | array  |            |        |
      | namespaceId   | string |            |        |
      | sets          | array  |            |        |
    When Read a page of up to 8 estate declarations in one run for the ontology maintenance screens, each as the estate details read answers it, or its refusal.
    Then it ends at one of its outcomes in ontology-declaration-set.v1
      | outcome  | classification | what it means | decided by |
      | RETURNED | success        |               |            |
    And it calls its providers
      | step | provider                | kind       | takes | spec | what it is asked for |
      | read | read-capability-details | capability |       |      |                      |
