@capability:ask-system-one
@root-scenario:ask-system-one
Feature: Ask System One
  Typed questions over a context are asked of the governed System One lane in
  one exchange: the lane's credential is read from the vault and the estate by
  reference, the questions are composed into one request and exchanged through
  http-exchange, and the answers return typed, or the lane's refusal returns
  named as CONTEXT_EXCEEDED, OVERLOADED, RATE_LIMITED, REFUSED, TOO_LARGE,
  UNAUTHORIZED or FAILED.

  @scenario:ask-system-one
  @input:ask-system-one-request
  @input-contract:system-one-request.v1
  @event:ask-system-one-requested
  @event-authority:ask-system-one.v1
  @outcome:ask-system-one-outcome
  @outcome-contract:system-one-answers.v1
  @outcome-terminal
  Scenario: Ask System One
    Given a context, a model and typed questions with the conversation's state
    When the questions are composed into one request and exchanged with System One through the governed HTTP exchange
    Then the typed answers return, or the lane's refusal returns named

  One request carries every question of the batch, so dense data is asked in one
  governed exchange rather than one call per question. The refusal names what
  the lane could not take, and an unanswered batch is never progress.
