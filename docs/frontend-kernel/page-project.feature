Feature: Operate a browser project by revision in Project code
  Scenario: Nest containers
    When I drag a container into another container
    Then it fits below the parent's label and retains its shapes and groups
    And dragging the parent moves all descendants together
    And dragging a nested object back onto the canvas restores its normal size
    And cancellation restores the original parent and placement
    And no container can become its own ancestor

  Scenario: Edit an SVG drawing on the live page
    Given the imported tiny-svg-editor library and its editable page in Project
    When I add rectangles, circles, triangles, diamonds or containers
    Then each press creates a distinct SVG object and selects it
    And Paint it red and Move right act on the selection
    When I drag a shape from any point on it across a scaled canvas
    Then the shape follows the pointer without snapping its center to the pointer
    And dropping inside a container parents the shape to that SVG group
    And dragging the container moves its contents by the same distance
    And dragging a shape out returns it to the canvas independently
    And cancelling a drag restores its placement and membership
    And the original JavaScript and the page's SEJ agree on the same gestures
    And reopening the saved source and running it again starts a fresh drawing

  Scenario: Start from a public GitHub URL
    Given New project in Project code and a public GitHub repository URL
    When I choose A GitHub repository, enter the URL and press Create
    Then read-public-source-repository resolves one full commit
    And read-public-source-file returns the verified text of each selected source at that commit
    And a new project keeps those sources, the entry, commit and inventory run as edit lines
    And it opens in Transform without installing packages or building the repository
    And reloading restores the files and import origin without admitting another run

  Scenario: Operate a library
    Given a library with no page of its own
    When I allow reuse of a saved page from a same-named project
    Then only a separate page whose entire library matches the verified snapshot can accompany it
    And the saved page joins the project separately from the repository files
    And without a matching page the preview offers the module's exported functions with user-supplied arguments

  Scenario: Stop an unsafe or incomplete import
    Given a malformed or credential-bearing URL, a partial inventory, substituted file, unsupported entry or failed save
    When I press Create
    Then Project code names the failure and never starts an unverified preview

  Scenario: Run an imported library without a package build
    Given a project with a TypeScript library and a JavaScript page entry, transformed at this revision
    When the person presses Run
    Then Live preview runs just this revision's SEJ on node-page
    And clicking Paint it red and Move right twice draws the same SVG as the original
    And Live circuit lights the operations each press reaches
    And reopening the saved project restores its files without admitting a run

  Scenario: Open a page on its own markup
    Given an import that holds the markup its script looks elements up in
    When its frame opens
    Then the frame draws the elements that markup declares, with their ids, classes and text
    And getElementById finds each one by the id the markup gives it
    And no script, link or address of the markup reaches the frame

  Scenario: Run a page that opens a dialog and listens for its own events
    Given a page whose markup declares a dialog
    When an event the page names reaches it
    Then showModal opens the dialog and close closes it
    And a listener for visibilitychange runs when the page is shown or hidden

  Scenario: Record what a page asks of the browser or of a library it does not hold
    Given a page that asks for a reload, or calls a library that is not in its import
    When a case runs it
    Then the reload is recorded and the frame stays as it is
    And each call to that library is recorded and answered with what the case says it answers
    And a call the case gives no answer for stops the case by name
    And a step the frame refuses stops the case, even where the page catches errors

  Scenario: Zoom a long circuit on the board
    Given an open project whose circuit is too long to read when it fits the board
    When the person presses Zoom in or Zoom out
    Then the board draws the circuit larger or smaller by one step about its centre
    When the person turns the wheel over the board or drags it
    Then the circuit zooms about the pointer or moves with it, and nothing it ends on is pressed
    When the person presses Fit
    Then the whole circuit fits the board again
    When the person presses a part of the circuit
    Then the board frames that part with what it touches at a scale its labels can be read
    And Fit then shows the whole circuit with the part still open
    And zooming keeps nothing, admits no run and leaves a playing run playing
    And presses in quick succession each count a whole step

  Scenario: Resize the panels around a running preview
    Given a project whose preview is running
    When the person drags a splitter, collapses a panel, resizes the window or scrolls
    Then the preview's frame stands exactly over its pane at the pane's new place and size
    And the drawing inside fits the frame's new width
    And the running page keeps its state

  Scenario: Open a project on its scenarios
    Given a project whose revision has scenarios kept with it
    When the person opens it in Project code
    Then the board shows the first scenario's Input, Event and Outcome with its variants
    And a picker lists every scenario, each Proposed or Accepted
    And no callback name, raw step or provider call is drawn before the person descends
    And zooming, fitting or resizing the board keeps the scenario cell

  Scenario: Descend from a scenario to its operations and circuits
    Given the board shows a scenario cell
    When the person presses its Event
    Then the board draws only the operations that discharge it, in order
    When the person presses an operation
    Then the board draws the circuit it is bound to with the operation's steps framed
    And the crumbs return to the same operation, Event and scenario on the same revision
    And every circuit stays one press away under All circuits

  Scenario: The agent proposes a revision's scenarios
    Given a project whose revision has no scenarios
    When the person presses Propose scenarios
    Then one run of propose-project-scenarios is admitted, and nothing else
    And the answer is kept as a project edit only once every binding resolves against the revision
    And every proposed scenario reads Proposed, and every element says whether it was derived or inferred
    And until the catalogue serves the command, Propose scenarios is drawn as not available yet

  Scenario: Accept or reject a proposed scenario
    Given a proposed scenario on the board
    When the person presses Accept
    Then the scenario reads Accepted and the change is kept as a project edit
    When the person presses Reject on another
    Then that scenario is removed and the change is kept as a project edit
    And opening, navigating or proposing again never changes a scenario's identity

  Scenario: Tell an added item from a refusal at capacity
    Given the scenario Add an item with its variants added, at-capacity and drag-active
    When the fixture opens a drawing of 63 items and presses + Circle
    Then the drawing has 64 items, Circle 64 is selected, and the variant added stands FIXTURE_PASSED
    When the fixture opens a drawing of 64 items and presses + Circle
    Then the drawing is unchanged, the caption reads "Drawing full (64 items)", and the result claims nothing for EXPECTED_REFUSAL
    And both runs ending RETURNED is kept as evidence and stands for neither variant

  Scenario: Run a scenario's fixtures where the person can see them
    Given a scenario whose variants carry fixtures
    When the person presses Run on its fixtures
    Then each fixture runs the revision's SEJ on node-page in a fresh sandboxed frame drawn in the preview pane
    And each step and each observation is drawn in place as it happens
    And the shared verifier decides each result under the claim rules, and nothing else types one

  Scenario: Recheck scenarios when the revision changes
    Given scenarios kept for an earlier revision
    When the person runs a revision whose digest differs
    Then every binding is checked against the new revision
    And a range that no longer resolves is drawn as stale and its results stand STALE
    And the steps no operation claims stay listed as Unassigned

  Scenario: Refuse an incomplete or untrusted revision
    Given a missing import, mismatched digest, unsupported type syntax, or an unbound effect
    When the person presses Run
    Then no incomplete revision starts and Project code says why
    And the preview cannot use the app's session, network, storage or parent document
    And an event attribute is refused even where the original would install it
