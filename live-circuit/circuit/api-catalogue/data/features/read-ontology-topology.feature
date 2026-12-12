@capability:read-ontology-topology
Feature: Read ontology topology
  As caller
  I want Read the estate topology an ontology maintenance screen draws, as the estate topology read answers it.
  So that The estate topology the ontology maintenance screens draw: the estate topology read (read-estate-execution-topology) within 500 capabilities and 2000 relationships, as it answers, through the host catalog's read-ontology-topology.

  Background:
    Given the input read-ontology-topology-request.v1
      | field | type | what it is | schema |
    When Read the estate topology an ontology maintenance screen draws, as the estate topology read answers it.
    Then it ends at one of its outcomes in estate-topology-result.v1
      | outcome  | classification | what it means | decided by |
      | RETURNED | success        |               |            |
    And it calls its providers
      | step | provider                       | kind       | takes | spec | what it is asked for |
      | read | read-estate-execution-topology | capability |       |      |                      |
