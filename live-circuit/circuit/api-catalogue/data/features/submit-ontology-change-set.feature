@capability:submit-ontology-change-set
Feature: Submit ontology change set
  As caller
  I want Apply a change set the ontology maintenance screens drafted to the estate, whole or not at all, each change by the estate's declared-change writer for its field, under the host's governed change.
  So that Apply a change set the ontology maintenance screens drafted to the estate, whole or not at all, each change by the estate's declared-change writer for its field, under the host's governed change.

  Background:
    Given the input submit-ontology-change-set-request.v1
      | field     | type   | what it is | schema |
      | changeSet | object |            |        |
    When Apply a change set the ontology maintenance screens drafted to the estate, whole or not at all, each change by the estate's declared-change writer for its field, under the host's governed change.
    Then it ends at one of its outcomes in ontology-change-set-submission.v1
      | outcome  | classification | what it means | decided by |
      | RETURNED | success        |               |            |
    And it calls its providers
      | step  | provider              | kind       | takes | spec                  | what it is asked for |
      | apply | apply-declared-change | capability |       | apply-declared-change |                      |
