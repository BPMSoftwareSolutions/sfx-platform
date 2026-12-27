@capability:download-artifact
@root-scenario:download-artifact
Feature: Download an artifact
  One retained artifact is prepared for its owner and dispatched for delivery:
  the preparation reads what the estate keeps for the artifact and names the
  capability that carries it, the dispatch runs that capability while the
  circuit runs, and the delivery returns, or returns undelivered with why not.

  @scenario:download-artifact
  @input:download-artifact-request
  @input-contract:artifact-download-request.v1
  @event:download-artifact-requested
  @event-authority:download-artifact.v1
  @outcome:download-artifact-outcome
  @outcome-contract:artifact-download.v1
  @outcome-terminal
  Scenario: Download one artifact
    Given an artifact's id and its owner principal
    When the download is prepared and dispatched to the capability the preparation names
    Then the artifact's delivery returns, or the download returns undelivered with why not

  The dispatch step chooses its capability from what the preparation read, so
  the call is resolved while the circuit runs, never from the step's position.
