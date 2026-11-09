# Structured-objective native verification

**Result: incomplete.** OV3 resumed the same conversation twice after the owner
installed the amendment. It preserved the original objective and previous 32 turns,
but did not reach an accepted objective contract or downstream business dispatch.
Both executions returned `CONTINUATION_REQUIRED` and `NOT_FULFILLED`; API exit zero
does not mean verification passed.

| Requested proof | Native observation | Remaining limit |
| --- | --- | --- |
| Objective stays intact | Original objective text is identical in both returned outcomes; history advances through turns 33–35. The extra candidate constraint was rejected. | No accepted semantic objective contract yet. |
| System One drives the loop | `jev-1.14.0` selects typed transitions inside `objective-agent-turn`, with state/turn-bound receipts and deterministic checks. | Business action selection and dispatch were not reached. |
| DeepSeek handles bounded variability | `deepseek/deepseek-flash` executes `objective-entry-variation`: HTTP 200, 1,186 input tokens, 1,945 output tokens. Its candidate cannot grant control authority. | Argument/reply variation did not execute. |
| Variability decreases downstream | Not demonstrated in these runs. | No accepted-contract → selected-action → resolved-arguments handoff chain. Local 3 → 1 → 0 fixture evidence is insufficient. |

The native controller digest matches the delivered amendment:
`sha256:dcd8c68ae78af30ba56b246359f00dd6db83162b0b1a01f99ba27829a30cbd29`.
This is controller revision evidence, not independent readback of every dependency.

The precise unfinished contribution is entry provenance and recovery:

1. At turn 33, DeepSeek copied the workflow's `evidencePolicy` into the candidate's
   constraints as though it were a quote from the user's objective. The extra text
   concerned retaining attachments and interpreting their references. It was not in
   the source objective. The validator correctly returned `OBJECTIVE_UNGROUNDED_QUOTE`
   and preserved the candidate without admitting it.
2. At turns 34 and 35, System One selected `INTERPRET_OBJECTIVE`, but its confidence
   was 0.74. The controller requires 0.8, so it returned
   `OBJECTIVE_ENTRY_SELECTION_UNQUALIFIED` without making a second interpretation
   attempt. The resumed state and selection were unchanged. No missing owner
   authorization was established.

The next estate contribution is to distinguish user-source provenance from workflow
instructions and give a known validation correction an explicit retained retry.
Do not weaken source validation or authority checks, discard the candidate, restart
the request, or rebuild completed capabilities. After that correction, resume this
same verification and retain the actual downstream handoffs.

System One also assessed the retained records in a separate evidence-analysis call.
It confirmed request preservation, entry-only variation, and unverified downstream
narrowing. Its broader loop-control classification was `UNVERIFIED` at confidence
0.2; that uncertainty is retained, not converted into acceptance authority.

The [machine-readable evidence map](2026-11-08-structured-objective-native-verification.json)
pins the source files and digests. Conversation:
`c70a85e0-72a4-4980-8cb7-f5f74b7fb640`.

- [First resumed run](https://sidefx-web-staging.azurewebsites.net/circuit/explorer?capability=request-capability-from-objective-v3&run=81b33fa0-dabd-ce0b-99cc-4e30a8e03d5b): turns 33–34.
- [Correction resume](https://sidefx-web-staging.azurewebsites.net/circuit/explorer?capability=request-capability-from-objective-v3&run=ba4dac78-e442-6a1b-c79c-89c558efe77f): turn 35.
- Retained-turn read: `4887b571-6c61-e77f-59ff-20e28f39bd53`.
- System One assessment: `8d444949-84b6-f2e5-9662-3fc61d0f4fc5`.

`AUT-DEBT-OBJECTIVE-CONTROL-001` and the structured-objective repair remain open.
No SLO attainment or new successful denominator unit is claimed. This verification
performed no installation or repair flight.
