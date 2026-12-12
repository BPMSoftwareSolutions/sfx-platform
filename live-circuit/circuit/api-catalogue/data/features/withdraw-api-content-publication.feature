@capability:withdraw-api-content-publication
Feature: Withdraw api content publication
  As caller
  I want Explicit authorized withdraw of one selected publication through the estate writer, with immutable source verification, optimistic concurrency and a durable idempotency receipt.
  So that Explicit authorized withdraw of one selected publication through the estate writer, with immutable source verification, optimistic concurrency and a durable idempotency receipt.

  Background:
    Given the input withdraw-api-content-publication-request.v1
      | field | type | what it is | schema |
    When Explicit authorized withdraw of one selected publication through the estate writer, with immutable source verification, optimistic concurrency and a durable idempotency receipt.
    Then it ends at one of its outcomes in withdraw-api-content-publication-result.v1
      | outcome  | classification | what it means | decided by |
      | RETURNED | success        |               |            |
    And it calls its providers
      | step    | provider                              | kind       | takes | spec | what it is asked for |
      | prepare | sfx-api-publication-selection-port.v1 | platform   |       |      |                      |
      | source  | read-content-publications             | capability |       |      |                      |
      | answer  | sfx-api-publication-answer-port.v1    | platform   |       |      |                      |
