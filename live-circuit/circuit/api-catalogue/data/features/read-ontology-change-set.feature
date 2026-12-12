@capability:read-ontology-change-set
Feature: Read ontology change set
  As caller
  I want Read one change set the caller kept, by the run that kept it, as it was kept.
  So that One change set the caller kept, by the run that kept it, as keep-ontology-change-set kept it: what the ontology maintenance screens open from Change sets, through the host catalog's read-ontology-change-set.

  Background:
    Given the input read-ontology-change-set-request.v1
      | field       | type   | what it is | schema |
      | principalId | string |            |        |
      | runId       | string |            |        |
    When Read one change set the caller kept, by the run that kept it, as it was kept.
    Then it ends at one of its outcomes in ontology-change-set.v1
      | outcome  | classification | what it means | decided by |
      | RETURNED | success        |               |            |
    And it calls its providers
      | step | provider        | kind       | takes | spec | what it is asked for |
      | read | read-run-output | capability |       |      |                      |
