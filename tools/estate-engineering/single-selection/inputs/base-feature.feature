@capability:request-capability-from-objective-v3 @root-scenario:request-capability-from-objective-v3
Feature: Request capability from objective v3
  As an estate owner
  I want Pursue the original objective through deterministic estate control: System One selects a revision-bound admissible action and retained evidence; generative inference supplies only bounded argument or reply variation. Retain dispatch intent before effects, observe and retain each result, recover completed work on resume, and close only with independent fulfillment evidence.
  So that objective-pursuit.v1 with retained turns, actual result, verified fulfillment or an explicit retained continuation for unfinished work. No model-supplied tool identity or completion hint grants control authority.

  @capability:request-capability-from-objective-v3 @scenario:request-capability-from-objective-v3 @input:request-capability-from-objective-v3-request @input-contract:objective-pursuit-request.v1
  @event:request-capability-from-objective-v3-requested @event-authority:request-capability-from-objective-v3.v1 @outcome:request-capability-from-objective-v3-outcome @outcome-contract:objective-pursuit-request.v1
  @root-scenario:request-capability-from-objective-v3
  @case:request-capability-from-objective-v3-control-contract
  Scenario: Request capability from objective v3
    Given a person's objective, before any model turn
      """json
      {"objective":"Inspect the declared objective controller without changing it.","principalId":"565de6d4-ebcd-408b-9359-04d21dc62183"}
      """
    When TypeSafe System One (ask-system-one) judges whether the objective only asks to fly the current flight plan of one named agent, with the objective carried through as context
    Then the carrier with route ROUTED and the fly-flight-plan call when the judgment is confident and the objective names an agent, else route LOOP with the original objective for the model turns
      | operation | path | equals |
      | request-capability-from-objective-v3.intent-decide | $.status | LOOP |

  @capability:request-capability-from-objective-v3 @scenario:request-capability-from-objective-v3-turn @input:request-capability-from-objective-v3-turn-request @input-contract:objective-pursuit-request.v1
  @event:request-capability-from-objective-v3-turn-requested @event-authority:request-capability-from-objective-v3-turn.v1 @outcome:request-capability-from-objective-v3-turn-outcome @outcome-contract:objective-pursuit-request.v1
  @case:request-capability-from-objective-v3-turn-control-contract
  Scenario: Request capability from objective v3 turn
    Given a person's objective, or the carrier of the previous turn
      """json
      {"objective":"Inspect the declared objective controller without changing it.","principalId":"565de6d4-ebcd-408b-9359-04d21dc62183"}
      """
    When System One selects a typed action and evidence, bounded variation supplies its arguments, the dispatch intent is durably retained, and the exact admitted action executes with observed result retention
    Then CONTINUE from retained evidence, or STOP with independently verified fulfillment or a retained continuation; no completed effect is blindly repeated
      | operation | path | equals |
      | request-capability-from-objective-v3.route | $.status | CONTINUE |

  @capability:request-capability-from-objective-v3 @scenario:request-capability-from-objective-v3-finish @input:request-capability-from-objective-v3-finish-request @input-contract:objective-pursuit-request.v1
  @event:request-capability-from-objective-v3-finish-requested @event-authority:request-capability-from-objective-v3-finish.v1 @outcome:request-capability-from-objective-v3-finish-outcome @outcome-contract:objective-pursuit.v1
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

  @capability:request-capability-from-objective-v3 @scenario:request-capability-from-objective-v3-routed @input:request-capability-from-objective-v3-routed-request @input-contract:objective-pursuit-request.v1
  @event:request-capability-from-objective-v3-routed-requested @event-authority:request-capability-from-objective-v3-routed.v1 @outcome:request-capability-from-objective-v3-routed-outcome @outcome-contract:objective-pursuit.v1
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

  @capability:request-capability-from-objective-v3 @scenario:request-capability-from-objective-v3-deterministic-summary @input:request-capability-from-objective-v3-deterministic-summary-request @input-contract:objective-summary-route.v1 @event:request-capability-from-objective-v3-deterministic-summary-requested @event-authority:request-capability-from-objective-v3-deterministic-summary.v1 @outcome:request-capability-from-objective-v3-deterministic-summary-outcome @outcome-contract:objective-capability-result.v1
  @outcome-terminal @case:request-capability-from-objective-v3-deterministic-summary-preserved-contract
  Scenario: Request capability from objective v3 deterministic summary
    Given the routed dispatch result of a capability that does not declare generate_summary
      """json
      {"contractId":"objective-summary-route.v1","result":{}}
      """
    When classify the child evidence and build the summary from the child result itself
    Then return RETURNED, REFUSED, FAILED or unknown evidence with the deterministic summary; no model call
      | operation | path | equals |
      | request-capability-from-objective-v3.finalize-deterministic | $.status | RETURNED |

  @capability:request-capability-from-objective-v3 @scenario:request-capability-from-objective-v3-model-summary @input:request-capability-from-objective-v3-model-summary-request @input-contract:objective-summary-route.v1 @event:request-capability-from-objective-v3-model-summary-requested @event-authority:request-capability-from-objective-v3-model-summary.v1 @outcome:request-capability-from-objective-v3-model-summary-outcome @outcome-contract:objective-capability-result.v1
  @outcome-terminal @case:request-capability-from-objective-v3-model-summary-preserved-contract
  Scenario: Request capability from objective v3 model summary
    Given the routed dispatch result of a capability that declares generate_summary
      """json
      {"contractId":"objective-summary-route.v1","result":{}}
      """
    When prepare the summary context, let the model summarize the retained child evidence and classify the result
    Then return RETURNED, REFUSED, FAILED or unknown evidence with the model summary; model completion does not establish objective fulfillment
      | operation | path | equals |
      | request-capability-from-objective-v3.return-result | $.status | RETURNED |
