Feature: Operate a browser project by revision in the Project IDE
  Scenario: Run an imported library without a package build
    Given an edit history with a TypeScript library and a JavaScript page entry
    And the project declares the page and its entry
    When the person presses Run circuit
    Then the catalogue reads the measured entry and its local imports by rule
    And the preview runs just this revision's SEJ on node-page
    And clicking Paint it red and Move right twice draws the same SVG as the original
    And each press opens its callback circuit and identifies its source line
    And an edit leaves the running revision pinned until the next Run circuit
    And reopening the saved project restores its files without admitting a run

  Scenario: Refuse an incomplete or untrusted revision
    Given a missing import, mismatched digest, unsupported type syntax, or an unbound effect
    When the person presses Run circuit
    Then no incomplete revision starts and the IDE displays the failure
    And the preview cannot use the app's session, network, storage or parent document
    And an event attribute is refused even where the original would install it
