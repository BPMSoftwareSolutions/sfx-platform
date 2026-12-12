@capability:list-ontology-reviews
Feature: List ontology reviews
  As caller
  I want List the caller's kept ontology reviews, newest first, up to six, each with the review its run kept.
  So that The caller's kept ontology reviews, newest first, up to six from their twelve newest completed keeps, each as keep-ontology-review kept it: the history the ontology maintenance screens' Quality trends draws, through the host catalog's list-ontology-reviews.

  Background:
    Given the input list-ontology-reviews-request.v1
      | field       | type   | what it is | schema |
      | principalId | string |            |        |
    When List the caller's kept ontology reviews, newest first, up to six, each with the review its run kept.
    Then it ends at one of its outcomes in ontology-review-history.v1
      | outcome  | classification | what it means | decided by |
      | RETURNED | success        |               |            |
    And it calls its providers
      | step      | provider           | kind       | takes | spec | what it is asked for |
      | list      | list-retained-runs | capability |       |      |                      |
      | read.read | read-run-output    | capability |       |      |                      |
