Feature: A measured conversion and its lesson obey the same SEJ contract
  Scenario: An approved rule selects the writer before it sees any source
    Given the conversion profile in .sej.schema.json
    When the catalogue mapping is built and the agent requests a reading
    Then both select the declared revision and the same digest of the profile
    And an earlier reading remains reproducible under its own rules

  Scenario: The outstanding console files supply the regression corpus
    Given each of the fourteen real entries with its own transitive imports
    When the declared reader attempts the complete module
    Then the agent can identify the first unmet condition by rule and source location
    And reloading the kept conversion retains that decision
    And a diagnostic alone cannot teach a successful repair

  Scenario: Learn only from a qualified operation
    Given a measured initialization with an earlier failure
    When the declared provider, ordered calls, attributes and outcome are proved
    Then only the covered statements earn a repair
    And a missing call, changed provider, rule or evidence invalidates the proof
    And a different file has to reproduce its own failure and success
