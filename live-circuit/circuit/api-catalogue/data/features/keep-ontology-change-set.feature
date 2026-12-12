@capability:keep-ontology-change-set
Feature: Keep ontology change set
  As caller
  I want Keep a change set a person drafted on the ontology maintenance screens as this run's output, as sent, once it is a change set.
  So that Keep a change set a person drafted on the ontology maintenance screens as this run's output, as sent, once it is a change set.

  Background:
    Given the input keep-ontology-change-set-request.v1
      | field     | type   | what it is | schema |
      | changeSet | object |            |        |
    When Keep a change set a person drafted on the ontology maintenance screens as this run's output, as sent, once it is a change set.
    Then it ends at one of its outcomes in ontology-change-set-kept.v1
      | outcome  | classification | what it means | decided by |
      | RETURNED | success        |               |            |
