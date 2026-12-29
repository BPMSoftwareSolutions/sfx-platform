@capability:publish-repository.v1
Feature: Publish the verified features and their circuits to cloud storage
  As an engineer
  I want to publish the verified canonical features and their scenario circuits to cloud storage with one approval
  So that they are kept by digest, and a later revision stores only what changed.

  One approval, given once by pattern, publishes every verified feature. The catalogue declares each feature through its authoring, and the features and their circuits are stored in cloud storage by digest. When a later revision moves the same code, the binding follows it, the verifier checks it again, and only the new binding is stored. Preview the exact project that will be stored. Each canonical feature refers to its scenario circuits by identity. Store every SEJ file and its declared dependencies by digest, together with the fixture and binding references needed to reproduce the project. Preserve the import by reference. Reject stale verification and unverified edits. Keep the file explorer alongside the manifest and highlight the selected circuit’s SEJ file during inspection. The approval is the signed-in engineer’s, as the run’s admission records it. Otherwise, or when the verification is stale or a stored digest read back differs, nothing is published and the reason is shown.

  Background:
    Given the input scenario-publication-request.v1
      | field         | type   | what it is                                                                                             | schema                                                                                                                                                                                                                                                        |
      | revision      | string | The verified revision, by the digest of its circuits.                                                  | {"type":"string","pattern":"^sha256:[0-9a-f]{64}$"}                                                                                                                                                                                                           |
      | verification  | string | The verification that held, by its digest.                                                             | {"type":"string","pattern":"^sha256:[0-9a-f]{64}$"}                                                                                                                                                                                                           |
      | authorization | object | The engineer’s one approval of the pattern: the scenarios document approved, who approved it and when. | {"type":"object","additionalProperties":false,"required":["pattern","by","at"],"properties":{"pattern":{"type":"string","pattern":"^sha256:[0-9a-f]{64}$"},"by":{"type":"string","minLength":1,"maxLength":200},"at":{"type":"string","format":"date-time"}}} |
    When Declare each verified feature through the catalogue’s authoring, and store the features and their circuits in cloud storage by digest.
    Then it ends at one of its outcomes in published-scenarios.v1
      | outcome     | classification | what it means                                                                                                                                                | decided by                      |
      | PUBLISHED   | success        | Every verified feature is declared, and the features and their circuits are stored in cloud storage by digest. A later revision stores only its new binding. | publish.status is "PUBLISHED"   |
      | UNPUBLISHED | failure        | Nothing is published: the approval isn’t the signed-in engineer’s, the verification is stale, or a digest read back differs. The reason is shown.            | publish.status is "UNPUBLISHED" |
    And it calls its providers
      | step    | provider                   | kind       | takes                                                                                                | spec                       | what it is asked for                                                                                                    |
      | files   | sej-editor                 | module     | feature-spec, component-source.v1, scenario-verification.v1, published-scenarios.v1                  | sej-editor                 | Open original files, edit and validate the working SEJ, follow declared calls and show the exact revision under review. |
      | declare | declare-feature-obligation | capability | scenario-publication-request.v1, scenario-verification.v1                                            | declare-feature-obligation | Declare each feature the engineer publishes, through the catalogue’s authoring.                                         |
      | publish | publish-project-scenarios  | capability | scenario-publication-request.v1, scenario-verification.v1, feature-obligation.v1, working-project.v1 | publish-project-scenarios  | Persist the canonical features and their scenario circuits in cloud storage, each by its digest.                        |
      | bind    | bind-feature-obligation    | capability | feature-obligation.v1                                                                                | bind-feature-obligation    | Follow the code a later revision moves, and bind the features to it again.                                              |
      | verify  | verify-scenario            | platform   | feature-obligation.v1, working-project.v1                                                            | verify-scenario            | Verify the moved revision on the same fixtures.                                                                         |
      | locate  | scenarios-js               | module     | feature-obligation.v1, scenario-verification.v1                                                      | scenarios-js               | Follow each bound range by its content and compare the two revisions’ digests.                                          |

  @scenario:inspect-project-files @providers:sej-editor
  Scenario: Review the project before publication
    Given the transformed project has passed verification
    When the engineer opens the publication manifest
    Then the project editor lists the feature and SEJ files with their digests

  @scenario:publish @providers:publish-project-scenarios
  Scenario: Approve the verified features
    Given every required fixture has passed
    When the engineer approves the pattern once
    Then the publisher includes every verified feature

  @scenario:persist-features @providers:declare-feature-obligation,publish-project-scenarios
  Scenario: Store the features and circuits
    Given the engineer has approved publication
    When the catalogue declares the features
    Then the publisher stores them and their circuits in cloud storage by digest

  @scenario:inspect-publication @providers:publish-project-scenarios
  Scenario: Find a stored circuit
    Given the revision has been published
    When the engineer opens the publisher’s record
    Then each circuit shows its digest and storage location

  @scenario:inspect-spec @providers:declare-feature-obligation
  Scenario: Inspect a declared feature
    Given an inferred feature has been declared
    When the engineer opens its catalogue entry
    Then the specification shows the canonical scenario in Gherkin

  @scenario:moved @providers:bind-feature-obligation,verify-scenario
  Scenario: Follow a change of location
    Given a new revision moves the same code
    When the binding service follows the code
    Then the verifier checks the new revision again

  @scenario:compare-bindings @providers:scenarios-js
  Scenario: Compare the two revisions
    Given the same code has moved
    When the scenario reader compares the digests
    Then only the binding digest has changed

  @scenario:follow-binding @providers:scenarios-js
  Scenario: Trace an operation after its code moves
    Given an operation’s implementation has moved
    When the engineer selects the operation
    Then the scenario reader shows the same behavior bound to its new location

  @scenario:publish-binding @providers:publish-project-scenarios
  Scenario: Reuse the stored circuits
    Given all verified circuits remain unchanged
    When the engineer publishes the new revision
    Then the publisher stores only the new binding

  @scenario:publish-savings @providers:publish-project-scenarios
  Scenario: Review the publication
    Given the new binding has been published
    When the engineer opens the comparison
    Then the publisher’s record shows how much work the agent handled
