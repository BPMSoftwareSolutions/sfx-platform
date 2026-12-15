# Publish one capability and activate a complete catalogue

Design proposal, December 14, 2026. The [product contract](../sla/product-contract.md#api-catalogue-change-granularity)
defines the goal and the current boundary. The experiment below made no changes on staging.

A change to one command should cost roughly the work to check that command and its dependants.
The person should still see the complete catalogue that will go live and be able to roll back
the entire change in one step.

## What makes a small change expensive

In [generation 72](verification-2026-12-14.md#api-catalogue-generation-72), one fixture input changed.
All 72 command documents already existed. Publish still took 210.851 s and Activate took 241.695 s.
Seven transformation steps across the two runs took 233.351 s. Storing the command documents and
candidate took 10.12 s. Avoiding redundant writes alone addresses a small part of the cost.

The [page](../../live-circuit/circuit/api-catalogue/js/publication.js#L175) starts from the verified
active documents and sends the resulting full list. The publisher checks the parent digest and
uses the list it receives as the entire membership of the next generation. Its compose step
takes the routes from that same request. The [receipt check](../../live-circuit/circuit/api-catalogue/js/publication.js#L227)
expects a write result for each document, then the manifest. Activation selects a language for
each entry and runs the full fixture list under the candidate.

**Do not send a partial list to the current Publish operation.** A one-entry request could
produce a one-entry catalogue. A wrapper that expands edits before calling Publish would still
pay the full publication cost. The publisher also checks that the operator invoked it directly.

## What fits the current boundary

Keep a command's public contract stable where its implementation is already supplied by an
estate declaration. For example, the existing [circuit reads](README.md#how-a-change-reaches-the-api)
call estate capabilities. An implementation revision behind a stable contract can be addressed
by its own declaration when the governed path supports it. Preserve the person's separate
publication and activation decisions, the admitted revision for in-flight runs and rollback.
Storing a declaration through **Author it** alone establishes none of these.

For a new command name or route in the API host catalogue, the current full generation path
still applies. The platform cannot grant a second writer access to the catalogue or select a
different publisher by itself. A new declaration behind an existing command also cannot create
a new top-level API route. Until an admitted contract supports the following change, the page
keeps the existing payload and verification. Neither a client shortcut nor a direct store write
qualifies.

## Proposed exchange for one command

1. **Read and review.** Start with an independently verified active digest. The editor computes
   a change against that exact parent. Show the command, affected routes and fixture differences.
   Preserve the draft on a stale basis. Require review against the new parent before retrying.
2. **Publish on request.** Use a distinct versioned contract, with the usual authority, request
   and effect identities. Give the capability ID and an explicit add or revise action. Add sends
   the document and its complete success cases. Revise sends only changed fields. A fixture edit
   is scoped by capability and its one-based position in the pinned parent. It may keep an
   unchanged input or expected answer. An explicit replacement list is a separate choice. Routes
   are identified by operation ID. Retirement requires a separate reviewed action.
3. **Resolve the candidate.** Verify the parent independently. Reuse intact document digests.
   Preserve the order of existing entries and routes, replacing in place and appending new ones.
   Reject duplicate edits, missing targets, shadowing, overlapping routes and unresolved bindings.
   Check the entire resulting index for integrity. Keep large unchanged bodies out of intermediate
   steps. Compute the complete immutable candidate digest once. No pointer moves at publication.
4. **Verify the receipt.** Bind it to the admitted change, operator, parent, candidate, affected
   IDs and actual writes. The page independently reconstructs the candidate digest before clearing
   the draft. A missing or mismatched receipt leaves the draft intact. A retry with the same effect
   identity must recover the same result or report a conflict.
5. **Activate separately.** Qualify the complete candidate under the existing rules first.
   Switch the pointer only if its version still matches the reviewed parent. Read back the exact
   active digest. A failed refresh calls for a fresh read. A rollback selects a verified ancestor
   under the same concurrency check. In-flight runs keep their admitted generation.

## Proof against a real release

The [offline comparison](../../tools/live-circuit/compare-catalogue-change.mjs) used the verified
active read of 72. To recover 71, it used the previous generation and parent from the retained
publication, and the 26 controller attachments from checkout `d7c4d48e`. Both reconstructed manifests
and all ordered document digests matched their [retained publication receipts](verification-2026-12-14.md#api-catalogue-generation-72).
The only edit was input 3 of `parse-frontend-syntax`, catalogue fixture 78.

| Compact UTF-8 JSON, excluding admission envelope | Bytes |
| --- | ---: |
| Existing Publish command | 3,224,550 |
| Proposed change with parent digest, command ID and replacement input | 205,379 |
| Bytes omitted | 3,019,171 (93.63%) |

The comparison inherited the other 71 entries, all 45 routes, the parser document and the full
1,151,149-byte expected answer. It reproduced the candidate
`sha256:6623f437562b9a97f04bdf9e8936be933219297191cf41ca324ac6400df1fd17`.
A wrong parent or ordinal failed the comparison. This establishes representation and digest
equivalence only. The prototype uses full reads as an independent check. It neither performs
admission nor measures a faster publication.

Run the [offline tests](../../tools/live-circuit/compare-catalogue-change.test.mjs) from the repository root.

```powershell
node --import ./tools/frontend-kernel/register.mjs --test tools/live-circuit/compare-catalogue-change.test.mjs
```

## Reducing verification time

Measure publication separately before reducing activation work. An unchanged document digest
alone says nothing about changed suppliers, authority, mappings, fixture state or callers.
For example, two commands can share data through fixtures without calling each other.
[Current activation evidence](../../live-circuit/circuit/api-catalogue/js/publication.js#L92)
requires observations from the candidate run itself.

Any later reuse would require an explicit evidence contract. Recheck changed commands, their
transitive callers, shared state and affected routes. Require complete dependency identities,
provider and language selections, policy revisions and matching successful evidence. Keep the
original run and revision visible for reused results. Unknown dependencies, stateful cases,
changed authority or incomplete evidence require fresh verification. Never count a refusal as
success or relabel an earlier observation as a fresh one.

Compare an addition, a document revision and a fixture-only edit with the existing path on the
same verified basis. Record request and intermediate bytes, operator wait, Publish, Activate,
and final readback separately. Check stale edits, competing activations, rejected fixtures,
receipt recovery, rollback and unchanged routes. Repeat across comparable releases before
claiming a time saving.
