Feature: Review a file by responsibility and improve its scenario boundaries
  A reviewer can trace each proposed scenario back to the actual declaration
  and assess whether a structural change preserves the original behavior.

  Scenario: Open a file with several responsibilities
    Given run-analysis/app.js has a saved conversion
    When the reviewer opens the file
    Then the overview separates finding runs, following a run and exporting results
    And it distinguishes declared identities from suggested responsibilities
    And shared operations, external dependencies and unassigned logic are discoverable
    And opening the overview starts no conversion or inference

  Scenario: Open a wide circuit when only line credits are available
    Given the saved circuit/circuit-runtime.js review of createCircuitRuntime
    And its trace has line credits but no usable scenario boundaries
    When the reviewer reopens its pinned link without a selected step or line
    Then the reviewer can choose a named operation without guessing where to zoom
    And "Call createRunContext" leads to line 83 of that revision
    And the selected operation, condition and outcome are readable together
    And the reviewer can return from the credited line to the same operation
    And the view identifies the missing boundaries without inventing a scenario

  Scenario: Review a branch after changing the available space
    Given the reviewer has selected a branch and a visit in a wide circuit
    When the reviewer opens the dock and narrows the board
    Then the selected operation and branch remain identifiable at a readable size
    And the reviewer can follow the branch and return to the same visit by keyboard
    And after fitting the whole diagram the reviewer can return to readable detail

  Scenario: Follow a use case across functions and files
    When the reviewer chooses "Export results"
    Then the overview shows the command, page request, answer and download preparation
    And opening "Process an export page" shows its input, event, conditions and outcomes
    And the next read cycle is distinct from a synchronous scenario call
    And the download request leads to the handler in page.js
    And returning restores the calling scenario, visit, branch and selected step

  Scenario: Revisit one scenario while collecting pages
    Given the first matching answer contains rows and a continuation
    When a later matching answer completes the export
    Then both visits point to one scenario definition
    And the first retains rows and requests no download
    And the second prepares the complete ordered rows and one download request
    And selecting a visit shows only its own observations

  Scenario: Preserve the branches that do not produce a download
    Given an export is awaiting its next answer
    When a response for a different key arrives
    Then the export remains unchanged and the shared dispatcher can serve other consumers
    When the matching response reports a failure
    Then the export clears with a failure notice and no download request
    And the failure remains visible from the use case overview

  Scenario: Select a source line shared by several responsibilities
    When the reviewer selects the shared tab update in the original
    Then every recorded caller is reachable through its own call site
    And the shared operation counts once in the file inventory
    And selecting a caller highlights its own SEJ and original ranges
    When the reviewer selects an executable line with no recorded relationship
    Then the old highlight clears and the missing relationship is explicit

  Scenario: Evaluate reuse of the export request builder
    Given two original sites construct the page request and its matching key
    When the reviewer opens the proposed extraction
    Then the review shows both sites, their inputs, results, consumers and dependency changes
    And any difference in continuation, page size, query, zone or key is visible
    And a similar name or matching shape alone cannot authorize reuse
    And the saved writing remains unchanged

  Scenario: Decline an unsafe split
    Given two operations share mutable state and must run in order
    When the proposed boundary would reorder their effects
    Then the review identifies the affected state, callers and effects
    And the operations may be grouped visually without claiming a new executable scenario
    And reload retains the review decision against the same revision

  Scenario: Check whether the revised composition improved the program
    Given a proposed composition and the previous writing for the same source
    When the reviewer compares both with the original under identical inputs
    Then the review shows before and after complexity, duplication, dependencies and gaps
    And child results and the full ordered effects are independently inspectable
    And earlier differences remain distinguishable from new discrepancies
    And a passing child cannot conceal a changed parent outcome
    And no comparison installs or authorizes the proposed replacement
