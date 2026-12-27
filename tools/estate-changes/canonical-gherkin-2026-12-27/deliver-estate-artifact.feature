@capability:deliver-estate-artifact
@root-scenario:deliver-estate-artifact
Feature: Deliver an estate artifact
  One artifact the estate retains is built into its output form and delivered
  to the named destination surface, and the delivery's receipt returns, or the
  delivery returns undelivered with why not.

  @scenario:deliver-estate-artifact
  @input:deliver-estate-artifact-request
  @input-contract:artifact-delivery-request.v1
  @event:deliver-estate-artifact-requested
  @event-authority:deliver-estate-artifact.v1
  @outcome:deliver-estate-artifact-outcome
  @outcome-contract:artifact-delivery-receipt.v1
  @outcome-terminal
  Scenario: Deliver one estate artifact
    Given an artifact reference, a destination reference, a media type, a name and a surface
    When the artifact's output is built and delivered to the destination
    Then the delivery's receipt returns, or the delivery returns undelivered with why not

  The artifact and the destination are both references the estate resolves:
  the delivery carries no value a reader of the run should not see.
