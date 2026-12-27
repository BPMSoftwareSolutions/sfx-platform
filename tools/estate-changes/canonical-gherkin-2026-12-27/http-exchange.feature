@capability:http-exchange
@root-scenario:http-exchange
Feature: HTTP exchange
  One HTTP request is exchanged with a remote service. A credential is reached
  only by its reference: the vault supplies its value, the declared header
  carries it, and nothing that reads the run sees it. The response returns with
  what the service answered, or the exchange's error returns named.

  @scenario:http-exchange
  @input:http-exchange-request
  @input-contract:http-exchange-request.v1
  @event:http-exchange-requested
  @event-authority:http-exchange.v1
  @outcome:http-exchange-outcome
  @outcome-contract:http-exchange-result.v1
  @outcome-terminal
  Scenario: Exchange one HTTP request
    Given a method, a url, a body with its media type, a safe header and a credential reference with its header and prefix
    When the credential is resolved from its reference and the request is exchanged with the remote service
    Then the response returns with what the service answered, or HTTP_ERROR returns with what the transport said

  Every governed outbound call of the estate goes through this exchange:
  ask-model, ask-system-one and scrape-web-page name it for their one step that
  leaves the boundary, so the credential rule holds in one place.
