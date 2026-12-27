@capability:ask-model
@root-scenario:ask-model
Feature: Ask a model
  One governed model request is asked of its declared provider. The provider's
  credential is read from the vault and the estate by reference, the request is
  composed for the provider's API and exchanged through http-exchange, and the
  answer is normalized into model evidence that carries the request's lineage.

  @scenario:ask-model
  @input:ask-model-request
  @input-contract:model-ask-request.v1
  @event:ask-model-requested
  @event-authority:ask-model.v1
  @outcome:ask-model-outcome
  @outcome-contract:model-ask-evidence.v1
  @outcome-terminal
  Scenario: Ask a model
    Given a model provider, a model role and a model request with its request id and lineage
    When the composed request is exchanged with the provider through the governed HTTP exchange
    Then the normalized model response returns as model evidence, or the exchange's failure returns named

  The credential never enters the circuit as a value: the vault and the estate
  answer its reference, the exchange carries it in the declared header, and the
  evidence that returns holds the request's lineage, never the secret.
