@experience:generated-capability-pages @contract:sidefx-page-bridge.v1
Feature: Invoke a generated canonical capability page in the signed-in workspace
  The estate capability render-invocable-scenario-page owns HTML and canonical topology.
  The platform owns authentication, explicit admission and observed transport.

  Scenario: Opening and inspecting a generated page is read-only
    Given a completed render-invocable-scenario-page run or its saved receipt
    When the user opens /circuit/generated and selects that receipt
    Then the host verifies the page contract, exact UTF-8 digest and scene selection
    And it mounts the HTML in an opaque-origin allow-scripts sandbox
    And no capability run is admitted by loading, navigation or inspection

  Scenario: Explicit host Invoke admits the selected capability once
    Given a verified page and an authenticated workspace session
    When the user selects the host-owned Invoke capability action
    Then the host requests JSON input with a one-use request identity
    And it checks the selected current circuit snapshot before admission
    And it submits the selected capability and input through POST /workspace/runs
    And an uncertain response retries the same admission key and original input
    And no page-origin message grants admission, arbitrary network or credential access

  Scenario: Execution evidence remains bound to the admitted run
    Given the admitted run identity
    When live or retained events are delivered
    Then event identities and contiguous cursors match that run
    And identical duplicates are ignored
    And conflicting, foreign, missing or truncated evidence holds the visualization
    And graph markers resolve only the captured root identity
    And authorization refusal clears private execution evidence
    And Resume reads the existing run without admitting another

  Scenario: Replay does not introduce future execution facts
    Given an ended run with captured execution evidence
    When the user replays, pauses, steps, changes speed or seeks backward
    Then backward seek rebuilds the captured prefix
    And the view shows no terminal outcome before its captured receipt
    And returning live restores the actual observed state
    And replay and navigation submit no new runs

  Scenario: Required transport shapes are explicit
    Then bridge messages conform to docs/contracts/sidefx-page-bridge.v1.schema.json
    And admission is {"object":"capability","operation":"observe","subject":"<capabilityId>","namespace":"sidefx:capabilities","input":{}}
    And admission uses the idempotency-key header and returns a UUID runId
    And events use eventId urn:sfx-api:run-event:<runId>:<cursor> and positive contiguous cursor
    And GET state, output, graph, events and events/stream are run-scoped read routes
    And a typed result state is completed or failed with the actual output value
