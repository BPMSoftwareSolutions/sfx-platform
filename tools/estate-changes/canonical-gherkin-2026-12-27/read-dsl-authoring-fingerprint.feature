@capability:read-dsl-authoring-fingerprint
@root-scenario:read-dsl-authoring-fingerprint
Feature: Read the DSL authoring fingerprint
  The authoring record of one declared capability is read from the estate: how
  many DSL capabilities the authoring kept for it and the fingerprint of what
  it kept, so a caller can tell what source stands behind the declaration.

  @scenario:read-dsl-authoring-fingerprint
  @input:read-dsl-authoring-fingerprint-request
  @input-contract:read-dsl-authoring-fingerprint-request.v1
  @event:read-dsl-authoring-fingerprint-requested
  @event-authority:read-dsl-authoring-fingerprint.v1
  @outcome:read-dsl-authoring-fingerprint-outcome
  @outcome-contract:read-dsl-authoring-fingerprint-result.v1
  @outcome-terminal
  Scenario: Read one capability's authoring fingerprint
    Given a capability's id
    When its authoring record is read from the estate
    Then the fingerprint returns with what the estate keeps for the capability

  The read is one estate statement and changes nothing.
