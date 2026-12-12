@capability:resolve-api-published-content-path
Feature: Resolve api published content path
  As caller
  I want Anonymous read of an active pinned publication or its exact declared asset only. Withdrawal revokes every path. Return verified bytes in JSON, never executable HTML on the API origin.
  So that Anonymous read of an active pinned publication or its exact declared asset only. Withdrawal revokes every path. Return verified bytes in JSON, never executable HTML on the API origin.

  Background:
    Given the input resolve-api-published-content-path-request.v1
      | field | type | what it is | schema |
    When Anonymous read of an active pinned publication or its exact declared asset only. Withdrawal revokes every path. Return verified bytes in JSON, never executable HTML on the API origin.
    Then it ends at one of its outcomes in resolve-api-published-content-path-result.v1
      | outcome  | classification | what it means | decided by |
      | RETURNED | success        |               |            |
    And it calls its providers
      | step    | provider                              | kind       | takes | spec | what it is asked for |
      | prepare | sfx-api-publication-selection-port.v1 | platform   |       |      |                      |
      | source  | read-content-publications             | capability |       |      |                      |
      | answer  | sfx-api-publication-answer-port.v1    | platform   |       |      |                      |
