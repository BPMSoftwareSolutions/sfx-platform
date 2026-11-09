# Calls before EV2 after state-revalidation removal

**Status:** native observation, 2026-11-09. No runtime changes made in this review.
Run `036ff7e4-b3f0-0745-6d72-3e992b40c243` is the owner's new screenshot.
[Retained evidence](after-removal.json) includes event cursors, timings, model
receipts and the raw trace envelope's digest. All 1,159 events were available with
no reported gaps.

[Read-only SQL inspection](sql-inspection/README.md) maps each statement below to
identity trace evidence or estate declarations/retained records, with executed
query verification and direct artifact-digest joins.

The run used one objective turn and one EV2 invocation. Admission to retained
completion was **21.91 seconds**; native start to exit was **16.26 seconds**.
EV2 began **10.00 seconds** after admission and its root invocation took **1.64
seconds**. The under-15-second target remains unmet; browser-visible delivery was
not separately measured.

The pictured cards group capability identities and their nested invocations. They
are not five serial business decisions. The root OV3 card is the enclosing request.

| Actual order before EV2 | Responsibility | Root-cell duration | Evidence |
| --- | --- | ---: | --- |
| System One at the front door | Flight-versus-loop route, tool ranking and memory. Already named EV2. | 1.361 s | Invocation 18; answer 73; cell 80 |
| System One in the turn loop | Chose EV2 again as exact reference `C101005V2351410`, with whole-request coverage. | 0.417 s | Invocation 122; answer 177; cell 184 |
| DeepSeek through `ask-model` | Constructed schema-bound `{symbol: MSFT, region: US}` arguments. | 2.193 s | Invocation 190; role `objective-argument-variation` at 252 |
| `apply-declared-change` | Wrote a `content-artifact-change` containing the dispatch intent before the business call. | 0.747 s | Invocation 256; receipt 306; controller `turn-plan` / `turn-issue` |
| EV2 | First business capability invocation. | 1.640 s | Invocation 310; root cell 1018 |

`http-exchange` is nested transport: three calls for those model invocations before
EV2, then a fourth inside EV2 for the price provider. Adding its time again would
double-count the parent invocation. `skip-provider-exchange` executes inside EV2
for unused provider branches; it is not a pre-EV2 task or another price request.

The duplicate System One call comes from retaining the older front-door ranker
while adding typed selection inside the loop. The pre-dispatch write comes from
the added generic dispatch-intent policy. Neither is an EV2 outcome requirement.
The latter records an intended action; it is not a feature-installation command.

The intended parent flow remains one capability selection, bounded arguments,
invocation and the child's declared outcome. Simplification belongs in that
generic estate orchestration, not in a ticker-specific shortcut. The evidence
identifies the duplicate selection and pre-dispatch writer for that correction;
it does not authorize suppressing the existing result/history recording or claim
that deleting these two costs alone establishes the full latency target.

The state-removal effect is visible: `prepare-variation`, `compose-model`,
`decide`, `issue`, `observe`, `route` and `return` are now about 0.010–0.295 seconds
each, instead of the previous multi-second repeated scans. The invocation graph
remains the same because that removal deleted SQL work inside the controller,
not capability nodes.
