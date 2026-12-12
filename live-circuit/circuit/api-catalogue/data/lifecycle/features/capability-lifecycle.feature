@capability:capability-lifecycle @status:proposed-for-review
Feature: A request is carried through a capability's lifecycle to its audience, or held at the first obligation it can't meet
  As a caller with a retained request
  I want the request carried through every stage of the capability's life, each stage proved by its own receipt
  So that it ends fulfilled for its audience, or held at the first obligation left unmet

  Carry the retained request to its audience or hold at the first unmet obligation.

  Background:
    Given the input capability-lifecycle-request.v1
      | field     | type   | what it is                                                                            | schema |
      | promise   | string | What the request promises                                                             |        |
      | audience  | string | Who the result is for                                                                 |        |
      | criterion | string | How the audience knows the promise is met                                             |        |
      | subject   | object | The capability or catalogue generation the request is about, by identity and revision |        |
    When each stage calls its foundational capability, and each readiness state lights from its own receipt
    Then it ends at one of its outcomes in capability-lifecycle-result.v1
      | outcome   | classification | what it means                                                  | decided by |
      | FULFILLED | success        | Every obligation of the request is met                         |            |
      | HELD      | failure        | An obligation is unmet, and the request holds at the first one |            |
    And it calls its providers
      | step      | provider                    | kind       | takes                                 | spec | what it is asked for                                                                   |
      | discover  | list-capabilities           | capability | intent, subject                       |      | Establish whether an existing capability or composition satisfies the need.            |
      | specify   | author-capability           | capability | source, choices                       |      | Retain the feature, scenarios, promise and acceptance criteria.                        |
      | declare   | store-declaration           | capability | declaration, revision, expectedDigest |      | Establish canonical contracts, mechanics, dependencies, bindings and composition.      |
      | validate  | trial                       | capability | candidate, revision, declared         |      | Establish structural completeness, compatibility and executable resolution.            |
      | authorize | scoped-grant                | capability | actor, scope                          |      | Bind permitted effects to the actor, scope and applicable revisions.                   |
      | publish   | publish-host-capabilities   | capability | subject, complete                     |      | Produce an identifiable, immutable candidate.                                          |
      | activate  | publish-host-capabilities   | capability | subject, published                    |      | Select the qualified revision for operational use.                                     |
      | resolve   | resolve-as-caller           | capability | caller, subject, active               |      | Demonstrate that the intended caller can discover and select it.                       |
      | execute   | execute-declared-capability | capability | subject, revision, available          |      | Perform the declared behavior under authorized conditions.                             |
      | observe   | read-run-evidence           | capability | subject, executed                     |      | Retain inputs, decisions, effects, outcomes and execution evidence.                    |
      | verify    | run-host-catalog-fixture    | capability | subject, criterion, observed          |      | Compare actual observations with declared expectations.                                |
      | fulfill   | establish-fulfillment       | capability | promise, audience, receipts           |      | Establish that the original request was satisfied and its result delivered.            |
      | evolve    | re-pin                      | capability | moved, revision                       |      | Introduce a new revision while preserving historical identities, evidence and lineage. |

  @scenario:fulfilled @status:proposed-for-review
  Scenario: A request whose every obligation is met is fulfilled
    Given a retained request and a capability that is declared, published, active and available to its caller
    When it runs, its evidence is observed and verified against the criterion
    Then the audience's own read is kept as the fulfillment receipt
    And it ends FULFILLED

  @scenario:held @status:proposed-for-review
  Scenario: A request with an unmet obligation holds where it stops
    Given a retained request with an obligation no receipt proves
    When the run reaches the stage that obligation needs
    Then the request holds there with what it was waiting for
    And it ends HELD
