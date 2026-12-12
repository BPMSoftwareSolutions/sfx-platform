@capability:list-ontology-declarations
Feature: List ontology declarations
  As caller
  I want List the estate declarations an ontology maintenance screen reviews, as the estate catalogue answers them.
  So that The estate declarations the ontology maintenance screens review: the estate catalogue (list-capabilities) as it answers, through the host catalog's list-ontology-declarations.

  Background:
    Given the input list-ontology-declarations-request.v1
      | field | type | what it is | schema |
    When List the estate declarations an ontology maintenance screen reviews, as the estate catalogue answers them.
    Then it ends at one of its outcomes in ontology-declarations.v1
      | outcome  | classification | what it means | decided by |
      | RETURNED | success        |               |            |
    And it calls its providers
      | step | provider          | kind       | takes | spec | what it is asked for |
      | read | list-capabilities | capability |       |      |                      |
