@OI-01 @OI-02 @OI-05 @OI-06 @OI-09 @OR-01 @OR-05
Feature: Preserve objective provenance and advance required entry work deterministically
  The estate retains the user's exact objective and completed contributions.
  Initial interpretation and correction of a reproduced validation failure are fixed transitions.
  Model inference resolves meaning, never permission to perform these required steps.

  Scenario: Start a simple or complex objective
    Given an uninterpreted retained objective and no completed interpretation attempt
    When the estate composes the entry turn
    Then the existing no-inference transport step precedes bounded entry interpretation
    And no confidence vote gates that interpretation

  Scenario: Correct source contamination after resumption
    Given a retained candidate with a known validation failure and remaining attempts
    When deterministic validation reproduces that failure against the exact original source
    Then the estate dispatches bounded correction with field-path diagnostics
    And user source is separate from workflow instructions and untrusted candidates
    And the corrected candidate still requires validation and System One semantic review

  Scenario: Preserve authority and completed work
    Given an accepted meaning or a completed prior module or effect
    When another entry unit fails or the interpretation budget is exhausted
    Then completed work and original identity remain retained
    And no fixed transition grants business authority or fabricates a model receipt
    And resume starts from the same unfinished contribution
