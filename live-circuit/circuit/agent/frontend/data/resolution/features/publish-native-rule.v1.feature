@capability:publish-native-rule.v1
Feature: Verify a rule against the engineer’s code and publish it
  As an engineer
  I want to prove the capability answers what my code answers before I publish it
  So that nobody gets a rule that differs from mine.

  The engineer’s method and its circuit are two ways of working out one rule. The result comparer runs both on every case, and at the inputs either side of every number a condition compares, so a boundary nobody wrote a case for still shows. Where they part, it names the condition. A kept case is part of the revision from then on. The publisher takes only the revision the comparison holds on: a change to the method, the circuit or its cases makes it stale. Approval names one revision by digest and its receipt says where it’s kept.

  Background:
    Given the input rule-publication-request.v1
      | field      | type   | what it is                                  | schema                                                                                                |
      | capability | string | The capability to publish, by its identity. | {"type":"string","pattern":"^([a-z][a-z0-9.-]*:)?[a-z][a-z0-9.-]*/[a-z][a-z0-9.-]*$","maxLength":250} |
      | version    | string | The version it is published at.             | {"type":"string","pattern":"^[0-9]+[.][0-9]+[.][0-9]+$"}                                              |
      | revision   | string | The exact revision approved, by digest.     | {"type":"string","pattern":"^sha256:[0-9a-f]{64}$"}                                                   |
      | scope      | string | The authority publishing asks for.          | {"type":"string","pattern":"^[a-z][a-z-]*:[a-z][a-z-]*$"}                                             |
    When Compare the engineer’s method with its circuit and publish only the revision they agree on, once the engineer approves it.
    Then it ends at one of its outcomes in rule-publication-result.v1
      | outcome     | classification | what it means                                                                                      | decided by                      |
      | PUBLISHED   | success        | The approved revision is stored by its digest and can be called from other projects.               | publish.status is "PUBLISHED"   |
      | UNPUBLISHED | failure        | The comparison doesn’t hold, the revision moved on or the approval is missing. Nothing was stored. | publish.status is "UNPUBLISHED" |
    And it calls its providers
      | step    | provider                  | kind       | takes                                                                    | spec                      | what it is asked for                                                                            |
      | compare | compare-native-results    | capability | rule-publication-request.v1                                              | compare-native-results    | Run the method and the circuit on every case and boundary, and name the condition they part at. |
      | publish | publish-project-scenarios | capability | rule-publication-request.v1, native-comparison.v1                        | publish-project-scenarios | Store the approved revision by its digest and answer its receipt.                               |
      | show    | native-project-js         | module     | native-comparison.v1, publication-receipt.v1, rule-publication-result.v1 | native-project-js         | Show both answers on each case, keep a case that parts them and ask for the approval.           |

  @scenario:compare-results @providers:compare-native-results,native-project-js
  Scenario: Compare your code with the circuit
    Given every case names the answer it expects
    When the result comparer runs the engineer’s method and the circuit on each one
    Then the code workspace shows both answers side by side

  @scenario:find-mismatch @providers:compare-native-results,native-project-js
  Scenario: Find where they part
    Given the engineer’s method now has a wrong boundary
    When the result comparer tries the inputs either side of it
    Then the code workspace shows where the answers part and the condition behind it

  @scenario:retain-mismatch @providers:native-project-js
  Scenario: Keep that case
    Given the two answers part on an input no case holds
    When the engineer keeps it as a case
    Then the code workspace runs it on every later revision

  @scenario:block-stale @providers:publish-project-scenarios,native-project-js
  Scenario: Stop a revision nobody verified
    Given a case was added and the boundary put right
    When they ask the publisher to publish
    Then the code workspace blocks it and shows the revision verified beside this one

  @scenario:verify-again @providers:compare-native-results,native-project-js
  Scenario: Verify it again
    Given this revision now holds the kept case
    When the result comparer runs every case again
    Then the code workspace shows the two agree on all of them

  @scenario:review-publication @providers:publish-project-scenarios,native-project-js
  Scenario: Review what you’d publish
    Given this is the revision that was verified
    When the engineer asks the publisher to publish
    Then the code workspace shows the authority it needs and what it changes, and stores nothing yet

  @scenario:approve-revision @providers:publish-project-scenarios,native-project-js
  Scenario: Approve exactly that revision
    Given publishing needs an authority the engineer holds
    When they approve that one revision and the publisher stores it
    Then the code workspace opens its receipt

  @scenario:release-savings @providers:native-project-js
  Scenario: See what verifying it here saved
    Given each step of this was recorded
    When the engineer opens the comparison
    Then the code workspace counts the work that nobody did by hand
