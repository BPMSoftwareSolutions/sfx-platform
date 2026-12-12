@capability:verify-capability-scenario-outcomes @status:proposed-for-review
Feature: Verify the declared scenario corpus against the standard harness law
  As capability verifier
  I want prove every declared scenario outcome obligation of one admitted capability from declared verification vectors
  So that The standard harness proves declared outcomes or reports the exact open proof binding; no scenario is silently counted as tested.

  a conformant or explicitly open corpus with per-scenario proof bindings, coverage, and a replayable receipt

  Background:
    Given the input capability-scenario-verification-record.v1
      | field                     | type    | what it is | schema |
      | contractId                | const   |            |        |
      | capabilityId              | string  |            |        |
      | capabilityAuthorityDigest | string  |            |        |
      | canonicalGraphDigest      | string  |            |        |
      | fixtureAuthorityRef       | string  |            |        |
      | targetProfile             | string  |            |        |
      | requiredScenarioIds       | array   |            |        |
      | verificationVectors       | array   |            |        |
      | requiredVerificationPaths | array   |            |        |
      | scenarioResults           | array   |            |        |
      | proofBindingResults       | array   |            |        |
      | coverageResults           | array   |            |        |
      | routeResults              | array   |            |        |
      | scenariosRequired         | integer |            |        |
      | vectorsExecuted           | integer |            |        |
      | assertionsEvaluated       | integer |            |        |
      | monotonicityDisposition   | enum    |            |        |
      | disposition               | enum    |            |        |
      | findingCodes              | array   |            |        |
      | receiptDigest             | string  |            |        |
    When prove every declared scenario outcome obligation of one admitted capability from declared verification vectors
    Then it ends at one of its outcomes in capability-scenario-verification-record.v1
      | outcome | classification | what it means | decided by |

  @scenario:effect-missing @status:proposed-for-review
  Scenario: A run whose outcome is right but whose effect is missing fails
    Given a run that ends REFUNDED, as its scenario expects, with no effect
    When its scenario is verified
    Then the run does not pass
