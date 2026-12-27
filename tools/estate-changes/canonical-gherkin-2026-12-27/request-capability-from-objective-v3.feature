@capability:request-capability-from-objective-v3
@root-scenario:request-capability-from-objective-v3
Feature: Request capability from objective v3
  As an estate owner
  I want Pursue the unchanged objective: one System One selection per needed action, bounded generative arguments, direct capability invocation and outcome-driven completion. Retain actual results and resume completed work.
  So that objective-pursuit.v1 with the actual capability result, retained request and turns, and an answer or continuation. No repeated initial ranking, pre-dispatch artifact call or post-outcome confidence vote.

  @scenario:request-capability-from-objective-v3
  @input:request-capability-from-objective-v3-request
  @input-contract:objective-pursuit-request.v1
  @event:request-capability-from-objective-v3-requested
  @event-authority:request-capability-from-objective-v3.v1
  @outcome:request-capability-from-objective-v3-outcome
  @outcome-contract:objective-pursuit-request.v1
  @case:request-capability-from-objective-v3-control-contract
  Scenario: Request capability from objective v3
    Given a person's objective, before any model turn
      """json
      {"objective":"Inspect the declared objective controller without changing it.","principalId":"565de6d4-ebcd-408b-9359-04d21dc62183"}
      """
    When the estate orders existing candidates deterministically and carries the original request into the turn loop
    Then the unchanged objective and supplied context reach the single System One selector; preparation makes no inference call
      | operation | path | equals |
      | request-capability-from-objective-v3.prepare-catalogue | $.status | LOOP |

  @scenario:request-capability-from-objective-v3-turn
  @input:request-capability-from-objective-v3-turn-request
  @input-contract:objective-pursuit-request.v1
  @event:request-capability-from-objective-v3-turn-requested
  @event-authority:request-capability-from-objective-v3-turn.v1
  @outcome:request-capability-from-objective-v3-turn-outcome
  @outcome-contract:objective-pursuit-request.v1
  @case:request-capability-from-objective-v3-turn-control-contract
  Scenario: Request capability from objective v3 turn
    Given a person's objective, or the carrier of the previous turn
      """json
      {"objective":"Inspect the declared objective controller without changing it.","principalId":"565de6d4-ebcd-408b-9359-04d21dc62183"}
      """
    When System One selects the capability once, bounded argument variation supplies its input, and the selected capability executes directly
    Then the actual outcome determines success; retain the result and original request, or continue unfinished work without repeating completed effects
      | operation | path | equals |
      | request-capability-from-objective-v3.route | $.status | CONTINUE |

  @scenario:request-capability-from-objective-v3-finish
  @input:request-capability-from-objective-v3-finish-request
  @input-contract:objective-pursuit-request.v1
  @event:request-capability-from-objective-v3-finish-requested
  @event-authority:request-capability-from-objective-v3-finish.v1
  @outcome:request-capability-from-objective-v3-finish-outcome
  @outcome-contract:objective-pursuit.v1
  @outcome-terminal
  @case:request-capability-from-objective-v3-finish-control-contract
  Scenario: Request capability from objective v3 finish
    Given the last turn of the conversation
      """json
      {"objective":"Inspect the declared objective controller without changing it.","principalId":"565de6d4-ebcd-408b-9359-04d21dc62183"}
      """
    When what the model learned is remembered for the person and the conversation is retained
    Then the reply to the person with the last call and every turn
      | operation | path | equals |
      | request-capability-from-objective-v3.return | $.status | RETURNED |

  @scenario:request-capability-from-objective-v3-routed
  @input:request-capability-from-objective-v3-routed-request
  @input-contract:objective-pursuit-request.v1
  @event:request-capability-from-objective-v3-routed-requested
  @event-authority:request-capability-from-objective-v3-routed.v1
  @outcome:request-capability-from-objective-v3-routed-outcome
  @outcome-contract:objective-pursuit.v1
  @outcome-terminal
  @case:request-capability-from-objective-v3-routed-control-contract
  Scenario: Request capability from objective v3 routed
    Given the carrier of an objective System One routed to fly-flight-plan
      """json
      {"objective":"Inspect the declared objective controller without changing it.","principalId":"565de6d4-ebcd-408b-9359-04d21dc62183"}
      """
    When the current flight plan of the named agent is flown with no model turn
    Then the reply to the person with the flight result
      | operation | path | equals |
      | request-capability-from-objective-v3.routed-reply | $.status | RETURNED |

  @scenario:request-capability-from-objective-v3-deterministic-summary
  @input:request-capability-from-objective-v3-deterministic-summary-request
  @input-contract:objective-summary-route.v1
  @event:request-capability-from-objective-v3-deterministic-summary-requested
  @event-authority:request-capability-from-objective-v3-deterministic-summary.v1
  @outcome:request-capability-from-objective-v3-deterministic-summary-outcome
  @outcome-contract:objective-capability-result.v1
  @outcome-terminal
  @case:request-capability-from-objective-v3-deterministic-summary-preserved-contract
  Scenario: Request capability from objective v3 deterministic summary
    Given the routed dispatch result of a capability that does not declare generate_summary
      """json
      {"contractId":"objective-summary-route.v1","result":{}}
      """
    When classify the child evidence and build the summary from the child result itself
    Then return RETURNED, REFUSED, FAILED or unknown evidence with the deterministic summary; no model call
      | operation | path | equals |
      | request-capability-from-objective-v3.finalize-deterministic | $.status | RETURNED |

  @scenario:request-capability-from-objective-v3-model-summary
  @input:request-capability-from-objective-v3-model-summary-request
  @input-contract:objective-summary-route.v1
  @event:request-capability-from-objective-v3-model-summary-requested
  @event-authority:request-capability-from-objective-v3-model-summary.v1
  @outcome:request-capability-from-objective-v3-model-summary-outcome
  @outcome-contract:objective-capability-result.v1
  @outcome-terminal
  @case:request-capability-from-objective-v3-model-summary-preserved-contract
  Scenario: Request capability from objective v3 model summary
    Given the routed dispatch result of a capability that declares generate_summary
      """json
      {"contractId":"objective-summary-route.v1","result":{}}
      """
    When prepare the summary context, let the model summarize the retained child evidence and classify the result
    Then return RETURNED, REFUSED, FAILED or unknown evidence with the model summary; model completion does not establish objective fulfillment
      | operation | path | equals |
      | request-capability-from-objective-v3.return-result | $.status | RETURNED |

  @scenario:prepare-objective-result-summary
  @input:objective-dispatch-result
  @input-contract:objective-dispatch-result.v1
  @event:prepare-objective-result-summary-requested
  @event-authority:prepare-objective-result-summary.v1
  @outcome:objective-model-request
  @outcome-contract:objective-model-request.v1
  @outcome-terminal
  Scenario: Prepare the objective result summary
    Given the dispatch result of the capability the objective ran
    When the summary context is prepared from the retained child evidence
    Then the model request that will summarize the result returns prepared

  @scenario:finalize-objective-result-summary
  @input:objective-model-response
  @input-contract:objective-model-response.v1
  @event:finalize-objective-result-summary-requested
  @event-authority:finalize-objective-result-summary.v1
  @outcome:objective-capability-result
  @outcome-contract:objective-capability-result.v1
  @outcome-terminal
  Scenario: Finalize the objective result from the model's summary
    Given the model's summary of the dispatch result
    When the summary is classified against the retained child evidence
    Then the capability result returns with the model's summary; model completion does not establish objective fulfillment

  @scenario:finalize-objective-result-deterministic
  @input:finalize-objective-result-deterministic-request
  @input-contract:objective-summary-route.v1
  @event:finalize-objective-result-deterministic-requested
  @event-authority:finalize-objective-result-deterministic.v1
  @outcome:finalize-objective-result-deterministic-outcome
  @outcome-contract:objective-capability-result.v1
  @outcome-terminal
  Scenario: Finalize the objective result deterministically
    Given the routed dispatch result of a capability that does not declare generate_summary
    When the child evidence is classified and the summary is built from the child result itself
    Then the capability result returns with the deterministic summary; no model call
