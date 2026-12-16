Feature: Judge a conversion against the original module
  Scenario: A saved structural success disagrees with the original
    Given the exact original, imported module digests and reader authority match the saved SEJ
    And the original and candidate are given independent copies of an input
    When the original returns NaN and the converted result contains null
    Then the comparison reports the case, path and distinct types
    And a matching serialized request cannot erase the state difference

  Scenario: The observed examples agree but evidence is missing
    When a required scenario is absent, a circuit was never called or a guard took only one arm
    Then report incomplete coverage, including source locations where available
    And do not certify replacement

  Scenario: A retained scenario exercises the application
    Given the same clock, initial documents, commands and recorded provider data
    When each implementation processes the scenario in a browser
    Then compare returned state, ordered reads, requested effects and markup
    And account for an independently reproduced renderer serial without ignoring actions or targets
    And a departure from the scenario fails even if both implementations agree

  Scenario: Evidence belongs to another revision
    When the source, import, saved run, mapping or executable steps differ
    Then refuse the comparison before evaluating the candidate
