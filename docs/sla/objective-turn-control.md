# Typed objective-turn control

**Status:** governing owner requirement, 2026-11-08, under the
[authoring SLA](authoring-sla.md). This requirement is not a claim that the repaired
controller is installed. The estate owns its implementation; identity owns the
model/role bindings and retained run evidence. No consumer, API host or runtime
kernel implementation change is authorized by this contract.

## Evidence behind the correction

Run `6f891600-ebec-8848-b8b9-22a780323cce` ended `NO_PROGRESS` after 16 turns
without constructing the requested provider-binding repair. System One
`jev-1.14.0` selected `agent-loop`; its ranked capabilities included
`construct-port-provider-binding`. The recorded first `objective-agent-turn`
model receipt identifies `deepseek/deepseek-flash`. The turn history shows
capability names used as procedure names and repeated discovery after truncated
results. This is an observed failed request, not a universal model-quality finding.

Source read `82355b78-8644-55b0-5841-6111a1811481` independently returned
`analysis.objective_agent_step`, revision digest
`sha256:b790feac9949d5ed0309a70e1588622e5e3b514417b8dd9196de3f923c1bdc3f`.
Its model response schema constrains `decision` to `CALL` or `ANSWER`, but
`capability` and `inputJson` are strings and `final` is a model-supplied boolean.
Dispatch has availability, authority, JSON and repeated-call checks. A second
repeated-call rejection sets `NO_PROGRESS`. Those guards prevent some bad calls;
they do not implement state-bound progress and recovery.

## Invariant division of responsibility

| Responsibility | Required owner and behavior |
| --- | --- |
| State and admissibility | Deterministic estate capabilities recover the original request, exact workflow revision, completed obligations, retained results and unresolved work; derive legal next actions. |
| Next-action inference | System One selects among typed action references supplied for that state. Selection carries its model/role binding, state revision and evidence references. It does not generate arbitrary executable tool names or serialized argument strings. |
| Missing variation | DeepSeek or another declared generative model receives one bounded authoring/interpretation task. Its retained output is an untrusted candidate under that task's output contract. It cannot choose lifecycle transitions, expand authority or declare fulfillment. |
| Admission and execution | Deterministic estate capabilities resolve the selected reference to exact capability/contracts and bound arguments, validate preconditions and authority, reconcile uncertain effects, and execute through the existing admitted route. |
| Observation and continuation | Retain the actual result and effect receipt before advancing. Update the obligation and evidence state; resume the first unfinished contribution. |
| Fulfillment | Close only with required criterion evidence and delivery readback. A model's `ANSWER`, `final`, or successful tool return is insufficient. |

This applies to every objective turn, not only initial intent routing. A model-name
swap that preserves free-form tool control does not satisfy the contract.

## Types, progress and recovery

- Action references are revision-bound members of the current admissible set.
  Capability, procedure, artifact, flight and authoring-unit identities have
  distinct kinds and resolvers. A capability name is not a procedure reference.
- Arguments come from validated request/state bindings or a separately validated
  variation result. JSON syntax alone does not establish semantic type correctness.
- Each action declares the obligation or unresolved fact it advances and the
  result/evidence predicate that demonstrates that advancement. Discovery is
  permitted when it resolves a named unknown; it is not itself fulfillment.
- Truncated evidence produces a typed continuation, projection or bounded
  System One reduction. It does not invite the same unchanged broad read.
- Repeating a completed action with unchanged input and relevant revisions is
  inadmissible. A transient retry requires a declared retry condition and effect
  reconciliation. Completed work and historical receipts remain retained.
- Invalid selection, insufficient confidence or no progress follows a declared
  recovery transition with a retained reason and next obligation. Exhausting an
  attempt budget preserves the open request and its continuation; it does not
  manufacture fulfillment or silently abandon the request.
- Missing routes become owned authoring obligations using the existing construction
  machinery. An actual missing owner decision or authority may require an explicit
  waiting disposition. Unverified work alone is not a blocker.

The existing durability, retry-integrity, fulfillment-integrity and authoring
completeness objectives apply. This contract adds no invented latency target or
claim of universal inference correctness.

## Required qualification

OV3 must retain canonical feature/scenario and workflow/model-role bindings for
the repaired controller, then prove: typed rejection of capability-as-procedure
input; continuation after truncated evidence; no unchanged discovery cycle;
bounded generative variation; recovery from interruption without repeating
completed effects; and refusal to close on a model answer without delivery proof.
Resume the retained provider-binding repair and original report request as the
operational acceptance case. Preserve the 13 completed financial reconciliations.

System One assessment `2e151c77-cf11-57d8-a366-ff698ad503c1` selected
`typed_estate_system_one` using 658 input and 62 output tokens. That is a bounded
interpretation of the owner's requirement, not installation or acceptance evidence.
