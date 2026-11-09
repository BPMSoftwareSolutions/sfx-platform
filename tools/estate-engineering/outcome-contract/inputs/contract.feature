Feature: Contracted capability outcomes determine success
  Scenario: Consume a successful delegated outcome
    Given System One selected a capability covering the unchanged objective
    And its input and outcome contracts are bound to exact revisions
    When bounded arguments are admitted and the capability returns its declared successful outcome
    Then retain and deliver that outcome without another model confidence decision
    And internal child workflows or model orchestration remain behind that boundary
  Scenario: Resume an outcome already retained
    Given the same request has a retained successful capability outcome
    When the request resumes
    Then consume that exact outcome without repeating the effect or calling a completion model
  Scenario: Preserve an unsuccessful outcome
    Given the capability returns a declared non-success or cannot establish its outcome contract
    When the parent consumes the result
    Then preserve the actual result and typed remaining work without fabricating success
