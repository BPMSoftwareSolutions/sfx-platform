@capability:list-ontology-change-sets
Feature: List ontology change sets
  As caller
  I want List the change sets the caller kept, newest first, each once as its newest keep answered it.
  So that The change sets the caller kept, newest first, each once as its newest keep among their 24 newest answered it, with its finding, subject, status and author: the list the ontology maintenance screens' Change sets draws, through the host catalog's list-ontology-change-sets.

  Background:
    Given the input list-ontology-change-sets-request.v1
      | field       | type   | what it is | schema |
      | principalId | string |            |        |
    When List the change sets the caller kept, newest first, each once as its newest keep answered it.
    Then it ends at one of its outcomes in ontology-change-set-list.v1
      | outcome  | classification | what it means | decided by |
      | RETURNED | success        |               |            |
    And it calls its providers
      | step      | provider           | kind       | takes | spec | what it is asked for |
      | list      | list-retained-runs | capability |       |      |                      |
      | read.read | read-run-output    | capability |       |      |                      |
