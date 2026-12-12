@capability:update-api-content-publication
Feature: Update api content publication
  As caller
  I want Explicit authorized update of one selected publication through the estate writer, with immutable source verification, optimistic concurrency and a durable idempotency receipt.
  So that Explicit authorized update of one selected publication through the estate writer, with immutable source verification, optimistic concurrency and a durable idempotency receipt.

  Background:
    Given the input update-api-content-publication-request.v1
      | field | type | what it is | schema |
    When Explicit authorized update of one selected publication through the estate writer, with immutable source verification, optimistic concurrency and a durable idempotency receipt.
    Then it ends at one of its outcomes in update-api-content-publication-result.v1
      | outcome  | classification | what it means | decided by |
      | RETURNED | success        |               |            |
    And it calls its providers
      | step            | provider                                   | kind       | takes | spec | what it is asked for |
      | prepare         | sfx-api-content-selection-port.v1          | platform   |       |      |                      |
      | source          | read-owned-html-source                     | capability |       |      |                      |
      | receipts        | sfx-api-content-receipts-port.v1           | platform   |       |      |                      |
      | receipt-source  | read-principal-html-receipts               | capability |       |      |                      |
      | retained        | sfx-api-content-retained-reference-port.v1 | platform   |       |      |                      |
      | retained-source | read-retained-artifact                     | capability |       |      |                      |
      | project         | sfx-api-content-package-port.v1            | platform   |       |      |                      |
      | writer          | apply-verified-content-publication         | capability |       |      |                      |
      | answer          | sfx-api-publication-answer-port.v1         | platform   |       |      |                      |
