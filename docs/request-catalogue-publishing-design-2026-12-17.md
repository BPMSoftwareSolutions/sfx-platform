# Design request: publish capabilities to the API catalogue in any number, 2026-12-17

Dated request to sfx-website for new design scenes. It extends the API catalogue maintenance design
(`designs/api-catalogue-maintenance`, read at `24d859e2`). The [product contract](sla/product-contract.md#api-catalogue-change-granularity)
governs until the owner adopts the design. Targets below are proposals for the design to confirm, not requirements.

**Answered, 2026-12-17.** sfx-website designed it at `de630e6d` (decision 18 of its integration plan). The platform adopted it,
as [Publishing any number of capabilities](maintenance/README.md#publishing-any-number-of-capabilities-2026-12-17) records, with each step
the publisher does not take yet held as not available. The owner's direction below decided
that publication takes any number, so the [product contract](sla/product-contract.md#api-catalogue-change-granularity) covers it. Building it is left.

## The owner's direction

On 2026-12-17 the owner said:

> We need to be able to publish one capability at a time. We also need the ability to publish two at a time, three at
> a time, and so forth. The publishing process should not force the entire catalogue to be published. We need full
> flexibility of publishing capabilities to the catalogue, without running into memory issues and other friction.
> Capability publishing needs to be cheap, fast, and inexpensive as it relates to time and resources.

The design should show that experience from the person's side first, then what each step costs and why it is bounded.

## Why now

Today a change of more than one capability republishes the whole catalogue. That no longer fits.

**What failed on 2026-12-17.** Six commands were staged for SideFX Foundry: three GitHub source commands and a fixture
twin for each. The page offered OK for each, found no refusal and staged them as one candidate. Publish then sent the
complete catalogue, 6,187,278 characters, because the page's light form takes only one capability. Both attempts ended
`KERNEL_DELIVERY_FAILED` about 200 seconds after admission. The API host's kernels stop a delivery at 195 seconds
(`--timeout 195000`), and its Pod was using 7.2 GiB of an 8 GiB request. The six commands added about 0.1 MB. The rest
was the 83 commands already published, sent again.

**What it left behind.** Each failed run is registered as a publisher run with no events, no output, no receipt and no
completion. The page treats such a run as possibly still in flight, and moves the pointer only when it can prove the gap
harmless from the verified receipts on either side. It can prove one gap, not two adjacent ones. Since the second
failure, at about 18:25 UTC, the page says "2 publisher runs have no readable receipt", and Activate is blocked for every
candidate, for everyone.

**What one capability at a time costs today.** The light form (`host-catalog-change.v1`, since 2026-12-15) sends only
what changed, for one addition or revision:

| Staging measurement | Whole catalogue | One capability |
| --- | ---: | ---: |
| Publish request, same basis (gen 78) | 5,197,743 bytes | 40,475 bytes |
| Publish, admission to completion | 210–356 s (gens 72–78) | 68 s (gen 79) |
| Activate, admission to completion | 252–474 s (gens 74–78) | 342 s (gen 79) |

Activation still verifies the whole candidate: every command compiles, and every fixture of every command runs (86 in
generation 79, 96 in generation 83). So a one-capability change still costs minutes. Six changes one at a time would cost
six publications and six full activations, about an hour. During readbacks after publication and activation, staging
evicted the API Pod twice under node memory pressure (generation 79). Opening the catalogue page reads the complete
active catalogue, 6.2 MB, before anything is drawn.

The record of the light form and its measurements is [incremental publication](run-circuit-performance/incremental-publication.md).

## What the design needs to show

Scenes in the design's own form (chapters of beats, each beat what is said and what is done). Each scene ends where the
person can see what happened and what it cost. Where a scene names a capability, use a real one from the active
catalogue. The Foundry's six commands are waiting and make a good first example.

1. **One capability.** Add a command, publish it and activate it. The person sees what is sent (only that command's
   document, fixtures and route), what is written and what is verified. They also see each step's time and size
   against the whole-catalogue form on the same basis.
2. **Several at once.** Stage the Foundry's three source commands and their three twins, and publish them as one
   candidate. The request carries the six documents and nothing of the other 83. Show how the person picks which
   staged changes go together, including publishing two of six and keeping four staged.
3. **What activation verifies, and why.** Activating a small change verifies what it touches: the changed commands, every
   command that calls them, shared state and changed routes. Where earlier evidence is reused, the person sees which run
   and revision it came from. An unknown dependency, changed authority or incomplete evidence is verified fresh. A
   refusal or an empty answer is never a pass ([fixtures prove a success](sla/authoring-sla.md#authoring-invariants)).
4. **A revision, a fixture-only edit and a retirement.** Revise one command's steps, edit one fixture's expected answer,
   and retire a command with its route. Today retirement forces the whole catalogue; it should not.
5. **Two people publishing.** Two people publish different changes on the same active generation. The second sees what
   moved, and either rebases onto the new generation when nothing they change was touched, or is refused, saying what
   conflicts. Nothing either published is lost.
6. **A failed publication.** A publication fails on the way (a kernel limit, a lost connection, a refused document).
   The person sees it failed and why, and nothing else is blocked by it: no one's Publish or Activate waits on a run
   that never delivered. Publishing the same change again is safe and makes the same candidate. Include how today's two
   lost registrations are closed by evidence, so moves are possible again.
7. **Roll back.** Return to a verified earlier generation without verifying the whole catalogue again, and show what is
   checked before the pointer moves.
8. **Cost, always visible.** Every publication and activation shows its request size, time, and the memory or kernel
   time it used. Compare each with the same change in the whole-catalogue form, and with the proposed budgets below.
9. **Opening the catalogue.** The page opens on the pointer and the list of commands, and reads a command's document
   only when it is opened, rather than the whole catalogue first.

## Proposed budgets, for the design to confirm

- **Size:** a publication's request and every intermediate value grow with what changed, never with the catalogue.
  No step holds the documents of unchanged capabilities.
- **Time:** publishing one capability takes seconds, not minutes; for example, under 20 s from admission at the
  95th percentile. Publishing N grows with the size of the N.
- **Verification:** activation time grows with the fixtures a change touches, not with the catalogue's size. For
  example, under 60 s when the affected set holds ten fixtures or fewer.
- **Limits:** no publication or activation approaches the host kernel's delivery limit, at any catalogue size.
- **Failure:** a failed run blocks no other person's Publish or Activate, and retrying the same change is idempotent.

## What stays as it is

- **Stable surfaces.** The API host and the SDA runtime kernel are not changed for this. A need is met by
  declarations in the catalogue or the estate (AGENTS.md).
- **The publisher's exception.** `publish-host-capabilities` is kept in the API host's image. The product contract
  allows one narrow exception to it: the light publication form, trimming intermediate data, and bounded parallel
  verification during activation and rollback. Publishing several capabilities as one change and reusing verification
  evidence go beyond that exception. The design should say what the exception must cover, so the owner can decide
  whether to widen it in the product contract.
- **The person's word.** Only Publish, Activate, Roll back and Read again admit the publisher. Opening, choosing and
  reading admit nothing.
- **Generations.** Each candidate is a complete, immutable generation named by its digest. It inherits what it does
  not change, and the pointer moves only by a conditional write after verification.
- **Fixtures.** Every fixture is a real kernel execution with only its data mocked, and proves a success.

## What to hand back

- The scenes, with their chapters and beats, in the API catalogue maintenance design or a design of their own.
- Draft contracts for the multi-capability change request and its receipt, and for the activation plan: what is
  verified fresh, what is reused and the evidence for each.
- The words the page uses for each state, cost and refusal.
- A dated decision record naming the commit to adopt it from.

sfx-platform will adopt the scenes into both clients in the API catalogue's own source
(`live-circuit/circuit/api-catalogue/`) and replay them in its scene tests. The Foundry's six declarations are ready to
publish once the design is adopted ([the Foundry record](foundry/README.md)).
