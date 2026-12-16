Feature: Inspect a conversion from either the original code or the saved SEJ
  A reviewer can follow an exact relationship when evidence exists
  and can see what is unaccounted for when it does not.

  Scenario: Understand a decision before opening the code
    Given the source and raw SEJ are folded
    When the reviewer opens "Resolve a typed time filter"
    Then the circuit explains what the caller asks for and what each bound means
    And the empty field exit is distinct from the invalid time branch
    And "Does this local time exist?" shows where each answer leads
    And the invalid branch shows the difference even when its operations are collapsed

  Scenario: Two collections have distinct roles
    Given the reviewer opens "Prepare a paged export" with technical IDs hidden
    When the reviewer follows the "More pages" branch
    Then the circuit explains why it keeps the accumulated rows and the continuation
    And only the "Last page" path reaches "Request the JSONL download"
    When the reviewer selects "Append this page to the export rows" and then "Choose visible columns"
    Then the original highlights line 626 and then line 628
    And each selection reveals its own SEJ, inputs and consumer
    And neither primary label is a numbered identifier or a generic "Create list"

  Scenario: Inspect the evidence for an inferred name
    Given "Request the invalid time marker" is inferred for "global-25"
    When the reviewer opens "Why this name?"
    Then the review shows the supporting source, provider request and use in "value-26"
    And the observed null remains visible beside the original NaN
    When the reviewer searches for "global-25" or toggles technical IDs
    Then the same operation, source selection and visit remain selected

  Scenario: Correct an interpretation independently of program behavior
    Given an inferred label says "Download completed" for the request on line 631
    When an authorized reviewer corrects the label to "Request the JSONL download" and saves
    Then reloading restores the correction on the circuit and in the SEJ reveal
    And the prior wording and review decision remain inspectable
    And the saved executable SEJ, technical IDs, source links and comparison verdict are unchanged
    When the supporting code changes
    Then the affected explanation says "Needs review" with the previous evidence available

  Scenario: There is too little evidence to infer a purpose
    Given the operation is known but its purpose cannot be supported
    When the reviewer opens the file
    Then the circuit describes the known operation and marks "Purpose unknown"
    And the reviewer can still inspect the original and saved SEJ
    And opening the file starts no inference or conversion

  Scenario: Select different operands on one line
    Given the reviewer has the precise design example for run-analysis/app.js
    When the reviewer selects "NaN" on line 605
    Then the selection contains only the operand at columns 257 through 259
    And the saved SEJ shows "run-analysis-app-read" and "global-25" and its requested name
    When the reviewer selects "fromWall(s, z)" on the same line
    Then the circuit identifies "import-12" with both arguments
    And Back returns to the selected "NaN" operand

  Scenario: Follow a condition in both directions
    When the reviewer selects the entire conditional in the nested read function
    Then each contributing operation is listed with its role in evaluation order
    And the reviewer can distinguish the condition and both results in "value-26"
    When the reviewer follows "global-25.value.item" back to its producer
    Then the code selects the fallback operand and keeps the condition in view

  Scenario: A saved trace supplies only a line
    Given several steps credit the same source line without field or operand ranges
    When the reviewer selects a token on that line
    Then the relationship says "Line only" and shows all credited steps grouped by circuit
    And it makes no claim of an exact correspondence

  Scenario: A passing structural example conceals a difference
    Given the file is converted and its structural examples pass
    When the reviewer selects the skipped New York hour in the From field
    Then the comparison shows original NaN and candidate null as different typed values
    And the original has a time filter chip that the converted view lacks
    And matching outbound reads remain visible
    When the reviewer chooses a valid time after the transition
    Then the fallback is skipped for this visit
    And the earlier difference remains visible for the file

  Scenario: A range contains an omitted branch
    Given a design case where a source branch has no SEJ
    When the reviewer selects a range covering a mapped branch and the omitted branch
    Then the range is partly mapped
    And the source index lists the missing branch even if all SEJ steps ran
    And the reviewer can distinguish an omitted operation from a non-executable comment

  Scenario: Inspect a generated step with more than one origin
    When the reviewer selects a generated guard with two contributing source ranges
    Then the explanation lists both ranges and the rule that required the guard
    And each range can be opened separately
    And a step without a recorded origin is listed as an unknown origin

  Scenario: Keep invocation identity when control flow diverges
    Given two visits to one helper and only one corresponding effect on the candidate side
    When the reviewer follows the second call into the helper
    Then the missing effect is visible without borrowing the first visit's value
    And returning restores the caller, selection and scroll position

  Scenario: Reopen a saved inspection
    Given the reviewer has access to both revisions and the retained comparison
    When the reviewer reopens the copied link
    Then the same source range, SEJ part, comparison case and occurrence are selected
    And inspection alone admits no run or write
    When a dependency changes
    Then the comparison remains available for its old pair and is stale for the current pair
    And missing or restricted evidence never becomes a match

  Scenario: Review with a keyboard and a narrow screen
    When the reviewer selects an expression with the keyboard and moves to the next difference
    Then the selected excerpt, counterpart and status can be identified without color
    And switching sides and reopening the agent dock preserves focus and selection
