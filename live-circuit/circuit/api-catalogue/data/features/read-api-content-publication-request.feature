@capability:read-api-content-publication-request
Feature: Read api content publication request
  As caller
  I want Caller-bound publication authority: request. Resolve only explicit immutable publication bindings; never render a source or admit reader jobs.
  So that Caller-bound publication authority: request. Resolve only explicit immutable publication bindings; never render a source or admit reader jobs.

  Background:
    Given the input read-api-content-publication-request-request.v1
      | field | type | what it is | schema |
    When Caller-bound publication authority: request. Resolve only explicit immutable publication bindings; never render a source or admit reader jobs.
    Then it ends at one of its outcomes in read-api-content-publication-request-result.v1
      | outcome  | classification | what it means | decided by |
      | RETURNED | success        |               |            |
    And it calls its providers
      | step    | provider                              | kind       | takes | spec | what it is asked for |
      | prepare | sfx-api-publication-selection-port.v1 | platform   |       |      |                      |
      | source  | read-content-publications             | capability |       |      |                      |
      | answer  | sfx-api-publication-answer-port.v1    | platform   |       |      |                      |
