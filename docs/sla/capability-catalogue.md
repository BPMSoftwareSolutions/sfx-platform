# Capability catalogue design contract

**Status:** governing design contract, version 1.0, effective 2026-12-17.
**Ownership:** the API host owns the catalogue store, the publisher and the reading of commands into its kernels. The SFX
platform owns the API catalogue's pages. Changes reach the store only through the publisher, on the operator's word.
This contract sits under the [product contract](product-contract.md). It binds end to end, in
[capability-catalogue.v1.json](capability-catalogue.v1.json), its [schemas](contracts/) and its
[observation ledger](capability-catalogue-observations/). [How this contract binds](#how-this-contract-binds) says how.

## Why this contract exists

On 2026-12-17 the owner asked to "think about SEJ+Kernel = execution", and said: "If there is a simple manifest of the SEJ
files (commands) in storage then discoverability is cheap." After reading how the catalogue is published, verified and read
today, the owner said: "We need to address these design decisions and stop accepting them as architecturally acceptable."

This contract states the intended design. The behavior recorded under [Conformance](#conformance-on-2026-12-17) departs from
it. Each departure is a defect to remove, and none of them is part of the design.

## The principle

A command is its SEJ document, and a kernel executes it. SEJ plus a kernel is execution. Nothing else is needed to run a
command: no estate read, no rebuild and no redeploy.

Everything the catalogue adds exists to say which SEJ is active and that it was proven. Its cost grows with what changed,
or with what is asked for. It never grows with the size of the catalogue.

## Terms

| Term | Meaning |
| --- | --- |
| Store | The API host's cloud storage bucket. It holds only the catalogue's objects. |
| Document | A command's SEJ (`sfx-api-host-capability.v1`). It is written once under its SHA-256 digest and never changed. |
| Fixture | One case a command must pass: an input and its expected success. It is written once under its digest. |
| Index | One generation's list of commands: each command's document, fixtures, routes and the commands it calls, all by digest. It is written once under its digest. It is the manifest. |
| Pointer | The one object that changes. It names the active index by digest and generation. |
| Evidence | What a fixture run observed, kept under its digest. It names the document, the dependency closure, the host image and kernel revisions and the identity it ran under. |
| Change set | Any number of additions, revisions and retirements, with their fixture and route edits, against one basis: the index digest and pointer version read. |
| Plan | What an activation must run fresh and what it may reuse, worked out from the change set and the index. |
| Delivery | One envelope to one kernel. The kernel stops it at its bound (195 s on staging). |

## The intended design

### Store and index

- **CAT-STORE.** Documents, fixtures, indexes and evidence are immutable objects under their own digest. An object is
  written only where none is, and one already present under its digest answers `EXISTING`. Nothing is ever deleted, so
  every index that was active can be active again.
- **CAT-INDEX.** An index names each command by namespace and id, with its document's digest and size, its routes, its
  fixtures by digest and size, and the commands it calls. It also names its generation and its parent index. It never
  holds a document's or fixture's body. Its size grows with the number of commands, and with nothing else.
- **CAT-POINTER.** The pointer moves only by a conditional write on the version that the activation's plan was made
  against. A pointer that moved in between refuses the write, naming what moved. Two people publishing never overwrite
  each other.

### Discovery and reading

- **CAT-DISCOVER.** A published read answers the pointer and the active index alone. A second read answers one command's
  document by digest, and one answers one fixture by digest. Listing the catalogue reads no document body. Opening a command
  reads only that command.
- **CAT-PAGES.** The API catalogue's pages, and every page that lists commands, discover them from the index. They read a
  document only when the person opens it. No page needs the whole catalogue, every document included, to draw.

### Loading and execution

- **CAT-LOAD.** A kernel resolves a request from the index of its generation. It reads a command's document the first time
  it runs that command, verifies it against its digest and keeps it by digest. A document whose digest is unchanged in a
  new generation is not read again. When the pointer moves, each kernel reads the pointer and the new index, and nothing
  else until a command is asked for.
- **CAT-PINNED.** A run executes under the generation it was admitted under, to its end.
- **CAT-WHOLE.** An index whose document is missing, or fails its digest, serves no command at all. A pointer that has not
  been read within the stale bound fails every published read with `HOST_CATALOG_STALE`. The bootstrap capabilities stay
  readable from the image, so the host can still report and roll back.

### Publication

- **CAT-CHANGE.** A publication carries a change set of any number of commands. It sends the body of each new or changed
  document and fixture, and names every unchanged one by digest without its body. It never sends the whole catalogue.
- **CAT-PROPORTIONAL.** A publication writes each new object once, then the candidate index, and moves no pointer. The bytes
  it sends, the objects it writes, its time and its memory grow with the change set.
- **CAT-IDEMPOTENT.** A change set's key is the digest of its basis and its changes. Publishing the same key again answers
  the candidate already made (`ALREADY_PUBLISHED`), even after a run that lost its connection wrote it. Nothing is
  written twice.
- **CAT-GRANTS-NOTHING.** Publication stores a candidate and serves nothing from it. Only activation changes what is served.

### Verification and activation

- **CAT-PLAN.** An activation runs its plan. The plan runs fixtures fresh for:
  - each command the change adds or revises;
  - its callers, and the readers of state it keeps;
  - a command whose route moved;
  - a command whose dependencies are unknown;
  - a command whose evidence is incomplete;
  - a command whose evidence ran under another identity where the expected answer is an authority's;
  - a command whose evidence ran under another host image or kernel revision.

  Every other command keeps its evidence, and the plan names that evidence's run and revision. A retired command that is
  still called or read refuses the candidate.
- **CAT-PROVEN.** A fixture run proves a command only by ending in the fixture's expected success. A refusal, a
  `NOT_FOUND`, a 4xx or an empty answer is never a pass
  ([authoring SLA](authoring-sla.md#authoring-invariants)).
- **CAT-ACTIVATE.** Activation is the plan's fixtures, then one conditional pointer write. The pointer names a complete,
  immutable index, so what is served is always one whole generation.
- **CAT-ROLLBACK.** Rolling back to an earlier index checks only that the index and every object it names read back by
  their digests, and that its evidence still holds: same image and kernel revisions, same authority. Then it moves the
  pointer conditionally. It does not verify the catalogue again.
- **CAT-PROPAGATE.** Every kernel answers from the new generation within the pointer's refresh interval after the write.

### Bounded work and state

- **CAT-BOUNDED.** A publication's change set is one delivery, and each fixture an activation runs is one delivery of its
  own. No delivery carries data that grows with the catalogue. Each catalogue delivery ends well inside the kernel's bound,
  and the Pod's memory stays within its request.
- **CAT-STATE.** The catalogue's state is the store: the pointer, the chain of indexes and the evidence. Safety comes
  from immutable objects and the conditional pointer write, never from blocking on run history. A publication or
  activation that fails, or is abandoned, leaves at most objects that nothing names. It blocks no other publication or
  activation, and nothing re-sends it on its own. A run that may still be writing is one still within its delivery bound.
  Once past it, the store says what it did.
- **CAT-RECEIPT.** Every publication, activation and rollback answers a receipt. The receipt names:
  - its writes, by digest;
  - the plan it ran: fixtures fresh, passed, reused and skipped;
  - its refusals;
  - its cost: bytes, time, peak memory, the number of deliveries and the largest delivery's time.

  A receipt records what happened. Nothing gates on a receipt being present.
- **CAT-AUTHORITY.** Only the operator bound by the host publishes, activates or rolls back. Only the publisher's credential
  writes the store, and the Pod's own identity only reads it. No document, fixture or index holds a secret's value. The
  capabilities that read, publish and roll back the catalogue stay in the image, and cannot be published away.
- **CAT-EXPLICIT.** Every refusal and failure is named (`HOST_CATALOG_CHANGED`, `HOST_CATALOG_STALE`,
  `HOST_CATALOG_DOCUMENT_MISSING` and the rest), and the person sees it in the page that asked.

### What the person sees of verification

- **CAT-SIGNALS.** Every page that shows a requirement or an objective draws it in one of four states:
  - *holds*: what was read meets its target, or holds to its schema;
  - *misses*: it misses its target or departs from its schema, with the figure drawn beside its target and each
    departure named;
  - *not verified*: nothing read yet shows it;
  - *not available yet*: the operation it needs is not published.

  The page works the state out by this contract's own rule: the same measure, target and schema the ledger is judged by.
  What nothing read shows is never drawn as holding, and an unpublished operation is never drawn as a failure.

## Service level objectives

These hold on staging. Each objective's predicate, unit, the requirements it depends on and its measure are in
[capability-catalogue.v1.json](capability-catalogue.v1.json). The figure for today is what was observed on 2026-12-17.

| Objective | What holds | Target | Today |
| --- | --- | --- | --- |
| CAT-SLO-DISCOVER | The active index is read alone | p95 ≤ 1 s; ≤ 2 KiB per command | No such read. The only read answers every document: 5.9 MB |
| CAT-SLO-OPEN | One command's document is read by digest | p95 ≤ 1 s for a document ≤ 1 MiB | Only by reading the whole catalogue |
| CAT-SLO-PAGE | An API catalogue view lists the active commands | p95 ≤ 5 s from navigation | 194 s on the web, 196 s on the desktop (Publishing) |
| CAT-SLO-PUBLISH | A change set of up to 10 commands, changed bodies ≤ 2 MiB, is published | p95 ≤ 20 s | One command per generation at best. The whole form (6.19 MB) failed at about 200 s, twice |
| CAT-SLO-ACTIVATE | An activation whose plan runs ≤ 10 fresh fixtures | p95 ≤ 60 s | Every fixture of every command: 5 min 42 s to 8 min 55 s |
| CAT-SLO-ROLLBACK | Roll back to a generation whose evidence holds | p95 ≤ 10 s | Verifies the whole catalogue again |
| CAT-SLO-PROPAGATE | Every kernel answers from the new generation | ≤ 15 s after the pointer write | Refresh 10 s. Each kernel then reads every document |
| CAT-SLO-COLD | A command's first request after a pointer move | ≤ 1 s added, p95 | Each kernel loads the whole catalogue first |
| CAT-SLO-HEADROOM | A catalogue delivery's time, and the Pod's memory | ≤ 50 % of the delivery bound; memory ≤ the Pod's request | Deliveries past 195 s; peak 9.74 GB on an 8 GiB request |
| CAT-SLO-UNBLOCKED | Failed or abandoned operations that block another | 0 | Two lost runs block every Activate since about 18:25 UTC |

The correctness requirements above (CAT-STORE to CAT-EXPLICIT) hold for every operation, with no error budget.

## Conformance on 2026-12-17

Each departure below is a defect against this contract. Fixing it can't be waived, deferred into the design or met by a
workaround that keeps the departure.

1. **No cheap read.** The only published read of the catalogue, `GET /sfx/v1/host-catalog/active`
   (`read-active-host-catalog`), answers the index and every command's document: 5.9 MB. The Publishing tab took 194 s to
   draw on the web and 196 s on the desktop. The index is in the store, but nothing serves it alone. Breaches CAT-DISCOVER,
   CAT-PAGES, CAT-SLO-DISCOVER, CAT-SLO-OPEN and CAT-SLO-PAGE.
2. **Publication is a long kernel run carrying the catalogue.** `publish-host-capabilities` is a 711 KB SEJ program in the
   image. It runs on the one staging Pod (4 vCPU, an 8 GiB request) under the kernels' 195 s bound.
   - The full form sends the whole candidate in the run's input: 6,187,278 characters for six new commands of about 0.1 MB.
     Runs `799cb6b9` and `9fda3e5c` ended `KERNEL_DELIVERY_FAILED` about 200 s after admission.
   - The incremental form (`host-catalog-change.v1`) takes one command per generation. Clients use it only when the newest
     receipt advertises it.
   - The index carries each command's fixtures inline.

   Breaches CAT-INDEX, CAT-CHANGE, CAT-PROPORTIONAL, CAT-IDEMPOTENT, CAT-BOUNDED and CAT-SLO-PUBLISH.
3. **Every activation runs every fixture of every command.** Activations on staging took 5 min 42 s to 8 min 55 s. Run
   `e8718364` made 77 language selections in 39 deliveries (34 s) and ran 86 fixtures in 80 deliveries (79 s). Its receipt
   took 18 s, and its peak memory was 9.74 GB on an 8 GiB request. Its pointer write is conditional, but what it ran
   before the write was every command's fixtures, not a plan. Rolling back verifies the whole catalogue again.
   Breaches CAT-PLAN, CAT-ACTIVATE, CAT-ROLLBACK, CAT-BOUNDED, CAT-SLO-ACTIVATE, CAT-SLO-ROLLBACK and CAT-SLO-HEADROOM.
4. **A run that dies leaves no receipt, and the page's guard then blocks every Activate.** The page's `publisherGuard`
   closes a run with no receipt only when a completed activation and publication bracket it. Two adjacent lost runs have
   blocked every Activate, for everyone, since about 18:25 UTC. When one heads the history, the page's Publish also falls
   back to the whole form. Breaches CAT-STATE, CAT-RECEIPT and CAT-SLO-UNBLOCKED.
5. **A pointer move makes every kernel load the whole catalogue.** The readers in the image (`CatalogReader.cs`,
   `catalog_read.mjs` and `catalog_snapshot.py` in sfx-api) read every document of the new index before answering. The
   reader's gate holds a request until the load ends. Breaches CAT-LOAD, CAT-SLO-PROPAGATE and CAT-SLO-COLD.
6. **The Publishing view judges by rules of its own.** Its cost strip (`costOf` in
   `live-circuit/circuit/api-catalogue/js/publishing-draw.js`) judges publication and activation time by their objectives'
   targets. It departs in three places:
   - It judges a rollback's time by the activation budget (60 s), not CAT-SLO-ROLLBACK's 10 s.
   - It judges kernel time by the whole delivery bound (195 s), not half of it.
   - It draws memory as holding, whatever it is.

   Breaches CAT-SIGNALS.

## Realization and authority

This contract states what the catalogue must be. It grants no authority to run, publish, activate or change any component.
What each departure touches decides who may remove it:

| Departure | Where it lives | Authority to remove it |
| --- | --- | --- |
| 1. No cheap read | A catalogue read; the API catalogue's pages | A new read declared and published through the API catalogue page. The read provider already offers the pointer and single documents by digest. The pages are the SFX platform's. Both are within today's authority. |
| 2. Publication carries the catalogue | The publisher declaration kept in the image | Beyond the [product contract's exception](product-contract.md#api-catalogue-change-granularity), which covers only the incremental form for one command. Widening it is the owner's decision. |
| 3. Whole verification | The publisher declaration kept in the image | The same exception. It covers bounded parallel verification, not a plan. The owner's decision. |
| 4. Run history blocks activation | The page's `publisherGuard` (SFX platform), and the publisher's receipts | The guard's rule is the platform's. It needs the evidence CAT-STATE names: the store's objects, the receipt's writes and the delivery bound. Writing evidence objects into the store is the publisher's, under the same exception. |
| 5. Eager load | The image's reader code | Host implementation. The standing rule ([AGENTS.md](../../AGENTS.md)) forbids changing it to meet a need. Whether this contract overrides that rule for the reader is the owner's decision. |
| 6. Signals by other rules | The Publishing view's cost strip (SFX platform) | The platform's, within today's authority. |

The image's readers accept only `host-catalog.v1`. An index that adds fields keeps that contract id. An index without
fixture bodies changes nothing the readers check.

## How this contract binds

[capability-catalogue.v1.json](capability-catalogue.v1.json) binds the contract in three layers.
`tools/slo/capability-catalogue.test.mjs` fails wherever a layer does not hold to what it names.

| Layer | What binds it | What fails when it does not hold |
| --- | --- | --- |
| Backend | Each object the store holds or an operation sends has a schema pinned by digest. The index, pointer and evidence are in [contracts/](contracts/). The change request, plan and receipt are the API catalogue's adopted contracts (`live-circuit/circuit/api-catalogue/contracts/`). Each operation names its route, what it takes and what it answers. Each requirement names the objects, schema parts and operations it constrains. | A schema changed without its pin. A requirement bound to a part no schema has. An index entry that carries a body. |
| UI | Each surface (the API catalogue and Maintenance, in both clients) names the catalogue reads its code may make, the views it draws and what each one shows. Every requirement and objective is shown on some surface. Each judged figure names the drawn element whose tone gives its state, under the contract's four signal states (CAT-SIGNALS). The Publishing view's budgets and limits are the objectives' targets and the environment's bounds. | A page reading beyond its surface. A requirement or objective no page shows. A figure drawn in a state its objective's rule does not give. A budget that drifts from its objective. |
| Observability | Each objective's measure names the values it reads, the receipt fields they come from (each checked against the receipt's schema), the bounds that qualify an observation, and its target. Observations sit in the [ledger](capability-catalogue-observations/), held to their schema. Each names its source, environment, revision and evidence. Conformance is computed from the ledger (`node tools/slo/capability-catalogue.mjs report`), never written by hand. | An observation of something the contract does not hold. A departure this document records that the ledger does not compute, or the reverse. |

The test's last part holds the SFX platform to the contract:
- CAT-PAGES: each surface's reads.
- CAT-STATE: a run past its delivery bound withholds nothing.
- CAT-SIGNALS: the Publishing view's cost strip, given receipts at each objective's target and just past it, draws each
  figure in the state the objective's rule gives.
- CAT-PLAN: the adopted plan contract names every reason to run a fixture fresh.

These tests stay red until the platform conforms. Departures owned by another component are computed from the ledger and
recorded under [Conformance](#conformance-on-2026-12-17). They are never asserted as expected.

### How the contracts make the objectives reachable

Each objective is missed today because something on its path grows with the catalogue. The contract removes that term. It
does not make any operation fast by itself: only the implementation can meet a target, and only an observation can show
that it has.

| Objective | What the contract removes | What the implementation must do | Whose |
| --- | --- | --- | --- |
| CAT-SLO-DISCOVER, CAT-SLO-OPEN | The 5.9 MB answer. The index holds no body (CAT-INDEX), and a document is read alone by its digest (CAT-DISCOVER). | Declare and publish `read-pointer`, `read-index`, `read-document`, `read-fixture` and `read-evidence` from the API catalogue page. Write the index without fixture bodies. | The reads: within today's authority. The index form: the publisher. |
| CAT-SLO-PAGE | Pages drawn from the whole catalogue (CAT-PAGES). | Both pages read the index, and a document only when it is opened. | SFX platform |
| CAT-SLO-PUBLISH | The whole catalogue in the request (CAT-CHANGE, CAT-PROPORTIONAL). | The publisher accepts `host-catalog-change.v2`: any number of changes, under a key (CAT-IDEMPOTENT). | The publisher declaration: the owner's decision |
| CAT-SLO-ACTIVATE, CAT-SLO-ROLLBACK | Running every fixture (CAT-PLAN, CAT-ROLLBACK). | The publisher runs `host-catalog-activation-plan.v1` and writes evidence naming its image, kernel and authority. Unchanged evidence is then reused, and a rollback checks instead of running again. | The publisher declaration: the owner's decision |
| CAT-SLO-PROPAGATE, CAT-SLO-COLD | Every document loaded on a pointer move (CAT-LOAD). | The readers load the index, then each document by digest on its first use. | The image's readers: the owner's decision |
| CAT-SLO-HEADROOM | Deliveries that carry the catalogue (CAT-BOUNDED). | The publication and activation rows above. Receipts carry their cost (`host-catalog-receipt.v2`). | The publisher declaration |
| CAT-SLO-UNBLOCKED | Blocking on run history (CAT-STATE). | The pages stop withholding actions for runs with no receipt. The store and the conditional pointer write keep the catalogue safe. | SFX platform |

Two targets rest on more than shape:
- The index schema bounds what an entry may hold, but not how many fixtures, calls or state names a command has. The 2 KiB
  per command in CAT-SLO-DISCOVER is a measured target, averaged over the index. The schema does not enforce it.
- A schema cannot bound a run's time. CAT-SLO-PUBLISH, CAT-SLO-ACTIVATE and CAT-SLO-ROLLBACK are met only when receipts show
  their cost within target.

## Measurement

- Cost, plan and fixtures come from the operations' receipts (CAT-RECEIPT), through the receipt fields each objective names.
  Memory comes from the receipts or the staging cluster's own metrics.
- Page times are observed in the web app on staging and in the desktop app, signed in, from navigation to the listed
  commands. No script reads the API directly to stand in for a page.
- Every observation names its source, environment and revision. One observation is a baseline, not attainment over a
  window.
- For a requirement, the newest observation of each subject decides. An objective is breached while any requirement it
  depends on is breached. Until the readers and the publisher conform, the objectives that depend on them are reported as
  breached, never as unevaluated.
- A pinned schema changes only with its digest in the contract, in the same commit.
