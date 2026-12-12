@capability:keep-ontology-review
Feature: Keep ontology review
  As caller
  I want Keep a review the ontology maintenance screens laid out as this run's output, as sent, once it is a review.
  So that Keep a review the ontology maintenance screens laid out as this run's output, as sent, once it is a review.

  Background:
    Given the input keep-ontology-review-request.v1
      | field  | type   | what it is | schema |
      | review | object |            |        |
    When Keep a review the ontology maintenance screens laid out as this run's output, as sent, once it is a review.
    Then it ends at one of its outcomes in ontology-review-kept.v1
      | outcome  | classification | what it means | decided by |
      | RETURNED | success        |               |            |
