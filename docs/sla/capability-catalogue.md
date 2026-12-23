# Capability catalogue design contract

**Status:** governing design contract, version 1.0, effective 2026-12-17.
**Ownership:** the API host owns the catalogue store, the publisher and the loading of capability declarations into the runtime kernel. The SFX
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

A catalogue entry identifies a capability by namespace and ID and points to its SEJ document by
digest. The runtime kernel resolves that document and executes the declared graph on invocation.
Loading the declaration requires no estate lookup, rebuild or redeployment. The graph can still
invoke estate capabilities as declared.

Everything the catalogue adds exists to say which SEJ is active and that it was proven. Its cost grows with what changed,
or with what is asked for. It never grows with the size of the catalogue.

## Terms

| Term | Meaning |
| --- | --- |
| Store | The API host's cloud storage bucket. It holds only the catalogue's objects. A project's documents are kept in the identity database ([product contract](product-contract.md#project-documents-in-identity)). |
| Document | A capability's SEJ (`sfx-api-host-capability.v1`). It is written once under its SHA-256 digest and never changed. |
| Fixture | One case a capability must pass: an input and its expected success. It is written once under its digest. |
| Index | One generation's list of capabilities: each capability's document, fixtures, routes and the capabilities it calls, all by digest. It is written once under its digest. It is the manifest. |
| Pointer | The one object that changes. It names the active index by digest and generation. |
| Evidence | What a fixture run observed, kept under its digest. It names the document, the dependency closure, the host image and kernel revisions and the identity it ran under. |
| Change set | Any number of additions, revisions and retirements, with their fixture and route edits, against one basis: the index digest and pointer version read. |
| Plan | What an activation must run fresh and what it may reuse, worked out from the change set and the index. |
| Delivery | One envelope to one kernel, stopped at its kernel's bound: 195 s for a request kernel and 3600 s for a run worker on staging. The publisher's runs have still ended at about 200 s ([publishing.json](../../live-circuit/circuit/api-catalogue/data/publishing.json) `limits.delivery`), so 195 s bounds a catalogue delivery here. Why a run of the publisher stops there is not established. |
| Operation | A way to invoke a capability. Each operation declares its intent, execution mode, execution history and result access under the [product contract](product-contract.md#capability-invocation-and-execution-characteristics). |
| Invocation | One execution of the capability with the supplied input. A synchronous query uses a published `GET` route. A synchronous command uses a declared `POST` route. Neither creates a run. |
| Run | A durable asynchronous execution. Publish, Activate and Roll back each submit a command to `POST /sfx/v1/runs` naming `publish-host-capabilities`. Each returns a run ID. The caller follows the run through queries. |

**Read again** reads the catalogue and the publisher's receipts again as synchronous queries, and
admits no run. The publisher's `read` operation, which Read again submitted until 2026-12-18, creates
a run even when it leaves the catalogue unchanged. Its run `f7c50fdd` is kept as the measured floor of
every publisher operation. Opening or refreshing the page only queries existing data. The operation
name alone does not determine its execution characteristics.

## The intended design

### Store and index

- **CAT-STORE.** Documents, fixtures, indexes and evidence are immutable objects under their own digest. An object is
  written only where none is, and one already present under its digest answers `EXISTING`. Nothing is ever deleted, so
  every index that was active can be active again.
- **CAT-INDEX.** An index names each capability by namespace and id, its document and fixtures by digest and size,
  each fixture's expected outcome and proof class, each route's four execution characteristics and the capabilities it calls.
  An expectation alone proves no invocation. The index names its generation and its parent index. It never
  holds a document's or fixture's body. Its size grows with the number of capabilities, and with nothing else.
- **CAT-POINTER.** The pointer moves only by a conditional write on the version that the activation's plan was made
  against. A pointer that moved in between refuses the write, naming what moved. Two people publishing never overwrite
  each other.

### Discovery and reading

- **CAT-DISCOVER.** A synchronous query returns the pointer and active index alone. Separate queries retrieve
  a capability document or a fixture by digest. Listing the catalogue retrieves no document bodies.
  Opening a capability retrieves only its own document.
- **CAT-PAGES.** Every page that lists capabilities discovers them from the index. Opening the API catalogue or choosing
  Read again queries the pointer, index, missing circuit outlines and receipts. Request missing outlines together and
  reuse each by document digest. Read a document, fixture or observation only when the person opens it. No query admits a run.

### Loading and execution

- **CAT-LOAD.** A kernel resolves a request from the index of its generation. It reads a capability's document the first time
  it invokes that capability, verifies it against its digest and keeps it by digest. A document whose digest is unchanged in a
  new generation is not read again. When the pointer moves, each kernel reads the pointer and the new index, and nothing
  else until the next invocation.
- **CAT-PINNED.** A run executes under the generation it was admitted under, to its end.
- **CAT-WHOLE.** An index whose document is missing, or fails its digest, serves no capability at all. A pointer that has not
  been read within the stale bound fails every published read with `HOST_CATALOG_STALE`. The bootstrap capabilities stay
  readable from the image, so the host can still report and roll back.

### Publication

- **CAT-CHANGE.** A publication carries a change set of any number of capabilities. It sends the body of each new or changed
  document and fixture, and names every unchanged one by digest without its body. It never sends the whole catalogue.
- **CAT-PROPORTIONAL.** A publication writes each new object once, then the candidate index, and moves no pointer. The bytes
  it sends, the objects it writes, its time and its memory grow with the change set.
- **CAT-IDEMPOTENT.** A change set's key is the digest of its basis and its changes. Publishing the same key again answers
  the candidate already made (`ALREADY_PUBLISHED`), even after a run that lost its connection wrote it. Nothing is
  written twice.
- **CAT-GRANTS-NOTHING.** Publication stores a candidate and serves nothing from it. Only activation changes what is served.

### Verification and activation

- **CAT-PLAN.** An activation runs its plan. The plan runs fixtures fresh for:
  - each capability the change adds or revises;
  - its callers, and the readers of state it keeps;
  - a capability whose route moved;
  - a capability whose dependencies are unknown;
  - a capability whose evidence is incomplete;
  - a capability whose evidence ran under another identity where the expected answer is an authority's;
  - a capability whose evidence ran under another host image or kernel revision.

  Every other capability keeps its evidence, and the plan names that evidence's run and revision. A retired capability that is
  still called or read refuses the candidate.
- **CAT-PROVEN.** A fixture run proves a capability only by ending in the fixture's expected success. A refusal, a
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

The observation kinds `read` and `run` identify what was measured. They correspond to synchronous
queries and asynchronous invocations respectively. The existing metric `bytesPerCommand` measures
index bytes per catalogue capability. The view IDs `commands` and `command` identify the capability
list and the selected capability. These identifiers remain stable for existing consumers.

These hold on staging. Each objective's predicate, unit, the requirements it depends on and its measure are in
[capability-catalogue.v1.json](capability-catalogue.v1.json). The figure for today is what was observed on 2026-12-17.

| Objective | What holds | Target | Today |
| --- | --- | --- | --- |
| CAT-SLO-DISCOVER | The active index is read alone | p95 ≤ 1 s; ≤ 2 KiB per capability | No such read. The only read answers every document: 5.9 MB |
| CAT-SLO-OPEN | One capability's document is read by digest | p95 ≤ 1 s for a document ≤ 1 MiB | Only by reading the whole catalogue |
| CAT-SLO-PAGE | An API catalogue view lists the active capabilities | p95 ≤ 5 s from navigation | 194 s on the web, 196 s on the desktop (Publishing) |
| CAT-SLO-PUBLISH | A change set of up to 10 capabilities, changed bodies ≤ 2 MiB, is published | p95 ≤ 20 s | One capability per generation at best. The whole form (6.19 MB) failed at about 200 s, twice |
| CAT-SLO-ACTIVATE | An activation whose plan runs ≤ 10 fresh fixtures | p95 ≤ 60 s | Every fixture of every capability: 5 min 42 s to 8 min 55 s |
| CAT-SLO-ROLLBACK | Roll back to a generation whose evidence holds | p95 ≤ 10 s | Verifies the whole catalogue again |
| CAT-SLO-PROPAGATE | Every kernel answers from the new generation | ≤ 15 s after the pointer write | Refresh 10 s. Each kernel then reads every document |
| CAT-SLO-COLD | A capability's first request after a pointer move | ≤ 1 s added, p95 | Each kernel loads the whole catalogue first |
| CAT-SLO-HEADROOM | A catalogue delivery's time, and the Pod's memory | ≤ 50 % of the delivery bound; memory ≤ the Pod's request | Deliveries past 195 s; peak 9.74 GB on an 8 GiB request |
| CAT-SLO-UNBLOCKED | Failed or abandoned operations that block another | 0 | Two lost runs block every Activate since about 18:25 UTC |

CAT-SLO-DISCOVER and CAT-SLO-OPEN measure published reads (synchronous queries), from the request to the response's last
byte. CAT-SLO-PUBLISH, CAT-SLO-ACTIVATE, CAT-SLO-ROLLBACK and CAT-SLO-HEADROOM measure runs (asynchronous invocations),
from the admission to the stored completion. The time
before the admission, while the page composes the request, is measured and named separately. CAT-SLO-PAGE measures a page
drawn from reads. The other three measure the catalogue's state.

The correctness requirements above (CAT-STORE to CAT-EXPLICIT) hold for every operation, with no error budget.

## What is reachable

On 2026-12-17, from retained evidence: what each objective can reach with the intended design built and today's API host and
kernels unchanged, what the person sees at that best, and the options not yet taken. Each verdict is computed from the best
figures against the target, and is *Unverified* while any of it rests on an assumption. Every measured figure links to
the line that retains it. The test holds each link to its quote, each verdict to its computation and this table to the
contract. Whether a best is acceptable is proposed here; the targets change only on the owner's decision.

Three findings change the picture:
- Every publisher operation pays about 25 s before its own work: the publisher's read, which writes nothing, took 25.2 s. Publish
  and Roll back cannot reach 20 s and 10 s while they run through the publisher.
- Today 63 to 77 s pass between the person's click and the run's admission, because requests carry the whole catalogue.
  Receipts do not count it. The person waits through it.
- A small declared read answered in 478 ms, so reading the index alone comes close to 1 s.

| Objective | Target | Best reachable | What the person sees at best | Verdict | Acceptable? (proposed) | Options not yet taken (owner) | Evidence |
| --- | --- | --- | --- | --- | --- | --- | --- |
| CAT-SLO-DISCOVER | ≤ 1 s; ≤ 2 KiB per capability, p95 | 0.9 s–1.4 s; 450 B–650 B per capability. From the request to the answer, at the client. | The capability list appears 1 to 1.5 s after the page opens. At 300 capabilities, 2 to 3 s. | **Narrow**: the target falls inside the range | Yes. Proposed: 1.5 s p95, reviewed for each further 100 capabilities; with a device cache, a repeat visit draws at once. | Keep the index on the device by its digest; draw it at once and confirm it by the pointer read, shown as checking. *A repeat visit draws in about 0 s.* (SFX platform)<br>A thin list index of about 150 bytes per capability, apart from the plan's fields. *About 12 KB instead of 35 to 50 KB.* (catalogue)<br>Start the pointer and index read when the app starts, not when the page opens. *The read overlaps the shell's own drawing.* (SFX platform) | measured: [0.84 to 0.93 s](../run-circuit-performance/verification-2026-12-14.md#L67)<br>measured: [in 478 ms](../run-circuit-performance/incremental-publication.md#L392)<br>measured: [the 715 KB one took 10.6 s](../run-circuit-performance/README.md#L696)<br>measured: [75 commands and 82 cases](../run-circuit-performance/incremental-publication.md#L371)<br>inferred: *An index entry with no body holds 450 to 650 bytes (the index schema's fields), 35 to 50 KB for 75 capabilities, adding 0.2 to 0.45 s at the measured cost per byte.* |
| CAT-SLO-OPEN | ≤ 1 s, p95 | 1.3 s–1.6 s. From the request to the answer, at the client, for a document of up to 100 KB. One near 1 MiB takes 6 to 10 s. | A typical capability's circuit appears about 1.5 s after the click. The few largest documents take 6 to 10 s. | **Not reachable**: above the target | Yes for typical documents, restated as 1.5 s up to 100 KB. The largest need a smaller first read to be acceptable. | Read a capability's document when the person hovers its row. *Most opens draw at once.* (SFX platform)<br>Keep documents on the device by digest. *A reopen draws at once.* (SFX platform)<br>An outline of each capability by digest in the index, read before the whole document. *The circuit draws in about 1 s whatever the document's size.* (catalogue) | measured: [0.84 to 0.93 s](../run-circuit-performance/verification-2026-12-14.md#L67)<br>measured: [5,197,743](../run-circuit-performance/incremental-publication.md#L437)<br>measured: [422 in 4.8 s](../coding-agent/README.md#L749)<br>measured: [the 715 KB one took 10.6 s](../run-circuit-performance/README.md#L696) |
| CAT-SLO-PAGE | ≤ 5 s, p95 | 3 s–4.5 s. From navigation to the listed capabilities and the active generation, signed in. | The catalogue and the active generation are drawn 3 to 4.5 s after navigation. Publishing's history completes at about 10 s, drawn as reading until then. | **Reachable**: within the target | Yes, with the target set for the first draw and the history drawn as it arrives. | One declared read answering the publisher runs' receipt summaries, not 18 run reads. *The history completes in about 3 s instead of about 10 s.* (catalogue)<br>Draw by rank with two reads in flight: pointer and index, then the newest receipts, then the rest. *The first draw never waits on the history.* (SFX platform) | measured: [Opening Login](../run-circuit-performance/verification-2026-12-14.md#L73)<br>measured: [0.84 to 0.93 s](../run-circuit-performance/verification-2026-12-14.md#L67)<br>measured: [drew the same tab after 194 s](../maintenance/README.md#L2587)<br>measured: [It read 18 receipts](../maintenance/README.md#L2584)<br>code: [four at first, then eight at a time](../maintenance/README.md#L2577)<br>measured: [A run read 0.6–0.85 s alone](../implementation-skills/capability-experience/README.md#L877) |
| CAT-SLO-PUBLISH | ≤ 20 s, p95 | 30 s–45 s. From admission to the receipt. Before admission, 2 to 3 s for a small request. | A new candidate appears 35 to 50 s after Publish. Today one capability takes 83 s, and the whole form fails. | **Not reachable**: above the target | Likely yes for a deliberate action with progress shown. 20 s is not reachable while every operation pays the publisher's 25 s. | Split the publisher into a small program for each operation. *A floor nearer an ordinary run's 6.5 to 7.7 s than 25 s; unmeasured.* (publisher)<br>Upload new bodies by digest before the run, two at a time and resumable; the run carries digests only. *A constant-size run, and a retry that sends nothing twice.* (publisher) | measured: [25.205 s from admission](../run-circuit-performance/incremental-publication.md#L431)<br>measured: [answered in 28 s](../coding-agent/README.md#L759)<br>measured: [Publish took 67.658 s from admission](../run-circuit-performance/incremental-publication.md#L440)<br>measured: [Publish took 210.851 s](../run-circuit-performance/incremental-publication.md#L11)<br>measured: [Run circuit, reading changed code](../run-circuit-performance/verification-2026-12-14.md#L75)<br>inferred: *Without fixture bodies in the index, the publisher's own work shrinks to the change. Its 25 s floor stays.* |
| CAT-SLO-ACTIVATE | ≤ 60 s, p95 | 42 s–55 s. From admission to the pointer moved, for a plan of up to 10 fresh fixtures in one language. Before admission, 2 to 3 s. | The new generation is live 45 to 55 s after Activate. Today 63 s pass before the run starts, then 342 s. A plan of fixtures that cross languages adds up to 8 s for each. | **Reachable**: within the target | Yes. | Verify at publish time. Activate then checks the candidate's evidence still holds and moves the pointer. *Activate takes about 27 to 30 s, and the person sees the verdict before deciding.* (publisher)<br>Keep language selections as evidence by digest, like fixtures. *About 0.45 s for each unchanged capability.* (publisher) | measured: [25.205 s from admission](../run-circuit-performance/incremental-publication.md#L431)<br>measured: ["ms": 34017](../../live-circuit/circuit/api-catalogue/data/publishing.json#L805)<br>measured: ["ms": 78657](../../live-circuit/circuit/api-catalogue/data/publishing.json#L810)<br>measured: ["ms": 18463](../../live-circuit/circuit/api-catalogue/data/publishing.json#L813)<br>measured: [33.763 seconds](../run-circuit-performance/incremental-publication.md#L359)<br>measured: [That is 63.178 s](../run-circuit-performance/incremental-publication.md#L454)<br>inferred: *Up to 10 selections paired take about 5 s and up to 10 fixtures about 10 s. A receipt that names its plan by digest takes 1 to 2 s.* |
| CAT-SLO-ROLLBACK | ≤ 10 s, p95 | 27 s–32 s. From admission to the pointer moved. | The previous generation is live about 30 s after Roll back. Today a rollback verifies the whole catalogue again: minutes. | **Not reachable**: above the target | Yes for a recovery action. | A small rollback program kept in the image beside the publisher. *About an ordinary run's 7 s.* (image)<br>One proof stored with each generation at activation, checked instead of every object. *The checks take about 1 s.* (publisher) | measured: [25.205 s from admission](../run-circuit-performance/incremental-publication.md#L431)<br>code: [publisher still verifies every candidate capability and fixture](product-contract.md#L270)<br>measured: [Run circuit, reading changed code](../run-circuit-performance/verification-2026-12-14.md#L75) |
| CAT-SLO-PROPAGATE | ≤ 15 s | 10 s–11 s. From the pointer write to the last kernel answering from the new generation. | Within about 10 s of Activate, every request is answered by the new generation. | **Reachable**: within the target | Yes. | Pages pass the generation they expect, so none ever draws two generations mixed. *No mixed answers in the 10 s.* (catalogue)<br>A shorter pointer refresh. *Seconds, for more pointer reads.* (host configuration) | code: [at most every 10 s](../run-circuit-performance/README.md#L182)<br>inferred: *Reading the new index takes about 0.3 s, by CAT-SLO-DISCOVER's model.* |
| CAT-SLO-COLD | added ≤ 1 s, p95 | added 0.4 s–0.7 s. A capability's first request after a pointer move, against the same request warm. | The first call of a changed capability is about 0.5 s slower. Unchanged capabilities are not slower at all. | **Unverified**: rests on an assumption | Yes, once measured. | On a pointer move, load only the documents whose digest changed. *The first request adds about 0 s, and the load still grows only with the change.* (readers) | measured: [5,197,743](../run-circuit-performance/incremental-publication.md#L437)<br>measured: [422 in 4.8 s](../coding-agent/README.md#L749)<br>assumed: *One store object reads in tens of milliseconds from the cluster. Nothing retained measures it.* |
| CAT-SLO-HEADROOM | a delivery ≤ 98 s; memory ≤ 8 GiB | a delivery 30 s–45 s; memory 1 GB–4 GB. The largest catalogue delivery, the publish run, and the Pod's peak memory. | No run stops at the bound, so no run is lost and no Activate is withheld. | **Unverified**: rests on an assumption | Yes. | Cap a delivery at 1 MiB and split larger change sets. *The largest delivery stays bounded whatever is staged.* (publisher) | measured: ["ms": 195000](../../live-circuit/circuit/api-catalogue/data/publishing.json#L31)<br>measured: [9741930496](../../live-circuit/circuit/api-catalogue/data/publishing.json#L44)<br>measured: [refused after 188.7 s](../run-circuit-performance/README.md#L698)<br>measured: [25.205 s from admission](../run-circuit-performance/incremental-publication.md#L431)<br>inferred: *Bounded, the largest delivery is the publish run, 30 to 45 s.*<br>assumed: *The Pod holds under 4 GB at rest. Nothing retained measures it.* |
| CAT-SLO-UNBLOCKED | ≤ 0 | 0. Each Publish, Activate and Roll back offered while another run has no receipt. | A failed run is shown with what the store says it did. Nobody's Publish, Activate or Roll back waits on it. | **Reachable**: within the target | Yes. | None needed | code: [A run with no receipt withholds nothing (CAT-STATE)](../../live-circuit/circuit/api-catalogue/js/model.js#L88) |

## Conformance on 2026-12-17

Each departure below is a defect against this contract. Fixing it can't be waived, deferred into the design or met by a
workaround that keeps the departure.

1. **Partial discovery.** On 2026-12-17 the only read answered the entire catalogue (5.9 MB). On 2026-12-18 staging
   generation 85 served `GET /sfx/v1/host-catalog/index?view=list` through `read-host-catalog-index`. The operator
   receives the selected revision, capability IDs and routes in `host-catalog-list.v1`. The default view retains
   the parent and document digests for earlier clients. Neither view provides the fixture references and sizes
   required by CAT-INDEX. Opening a circuit or revising its steps still requires `read-active-host-catalog`.
   A list alone cannot authorize a change. See the [staging checks](../maintenance/README.md#catalogue-generation-85).
   Breaches CAT-INDEX, CAT-DISCOVER, CAT-PAGES, CAT-SLO-DISCOVER, CAT-SLO-OPEN and CAT-SLO-PAGE.
2. **Publication is a long kernel run carrying the catalogue.** `publish-host-capabilities` is a 711 KB SEJ program in the
   image. It runs on the one staging Pod (4 vCPU, an 8 GiB request) under the kernels' 195 s bound.
   - The full form sends the whole candidate in the run's input: 6,187,278 characters for six new capabilities of about 0.1 MB.
     Runs `799cb6b9` and `9fda3e5c` ended `KERNEL_DELIVERY_FAILED` about 200 s after admission.
   - The incremental form (`host-catalog-change.v1`) takes one capability per generation. Clients use it only when the newest
     receipt advertises it.
   - The index carries each capability's fixtures inline.

   Breaches CAT-INDEX, CAT-CHANGE, CAT-PROPORTIONAL, CAT-IDEMPOTENT, CAT-BOUNDED and CAT-SLO-PUBLISH.
3. **Every activation runs every fixture of every capability.** Activations on staging took 5 min 42 s to 8 min 55 s. Run
   `e8718364` made 77 language selections in 39 deliveries (34 s) and ran 86 fixtures in 80 deliveries (79 s). Its receipt
   took 18 s, and its peak memory was 9.74 GB on an 8 GiB request. Its pointer write is conditional, but what it ran
   before the write was every capability's fixtures, not a plan. Rolling back verifies the whole catalogue again.
   Breaches CAT-PLAN, CAT-ACTIVATE, CAT-ROLLBACK, CAT-BOUNDED, CAT-SLO-ACTIVATE, CAT-SLO-ROLLBACK and CAT-SLO-HEADROOM.
4. **A run that dies leaves no receipt.** Until 2026-12-18 the page's `publisherGuard` then blocked every Activate: it
   closed a run with no receipt only when a completed activation and publication bracketed it, and two adjacent lost runs
   blocked every Activate, for everyone, from about 18:25 UTC on 2026-12-17. When one headed the history, the page's
   Publish also fell back to the whole form. On 2026-12-18 the platform removed the guard: the page withholds nothing for
   a run with no receipt and publishes on the newest receipt read. The ledger keeps CAT-STATE and CAT-SLO-UNBLOCKED
   breached until a client observes that. The run still leaves no receipt. Breaches CAT-STATE, CAT-RECEIPT and
   CAT-SLO-UNBLOCKED.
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
| 1. Partial discovery | Catalogue reads and their pages | Declare the missing reads through the API catalogue page. The provider offers the pointer and individual documents by digest. The SFX platform owns the pages. |
| 2. Publication carries the catalogue | The publisher declaration kept in the image | Within the [product contract's exception](product-contract.md#api-catalogue-change-granularity), which the owner widened to any number of capabilities on 2026-12-17. The build is left, and its delivery to staging needs the owner's word. |
| 3. Whole verification | The publisher declaration kept in the image | The same exception, which covers the activation plan. The build is left. |
| 4. A lost run leaves no receipt | The publisher's receipts. The page's guard, which made it block activation, was removed on 2026-12-18 (SFX platform) | Writing evidence objects into the store, so the store says what a lost run did, is the publisher's, under the same exception. |
| 5. Eager load | The image's reader code | Host implementation. The standing rule ([AGENTS.md](../../AGENTS.md)) forbids changing it to meet a need. Whether this contract overrides that rule for the reader is the owner's decision. |
| 6. Signals by other rules | The Publishing view's cost strip (SFX platform) | The platform's, within today's authority. |

The image's readers accept only `host-catalog.v1`. An index that adds fields keeps that contract id. An index without
fixture bodies changes nothing the readers check.

## How this contract binds

[capability-catalogue.v1.json](capability-catalogue.v1.json) binds the contract in three layers.
`tools/slo/capability-catalogue.test.mjs` fails wherever a layer does not hold to what it names.

| Layer | What binds it | What fails when it does not hold |
| --- | --- | --- |
| Backend | Each object the store holds or an operation sends has a schema pinned by digest. The index, pointer and evidence are in [contracts/](contracts/). The change request, plan and receipt are the API catalogue's adopted contracts (`live-circuit/circuit/api-catalogue/contracts/`). Each operation names its four execution characteristics, and the schema admits only the product contract's supported operations: a synchronous query on a `GET` route, a synchronous command on a `POST` route, or a command that submits an asynchronous invocation through the shared runs endpoint. The asynchronous operation has no dedicated route. Each names what it takes, executes and answers. An objective that measures reads measures synchronous queries, and one that measures runs measures asynchronous invocations. Each requirement names the objects, schema parts and operations it constrains. | A schema changed without its pin. A requirement bound to a part no schema has. An index entry that carries a body. An operation in a combination the product contract does not support, a characteristic or supported operation the schema and the product contract name differently, or an objective that measures a read by a run. |
| UI | Each surface (the API catalogue and Maintenance, in both clients) names the catalogue reads its code may make, the views it draws and what each one shows. Every requirement and objective is shown on some surface. Each judged figure names the drawn element whose tone gives its state, under the contract's four signal states (CAT-SIGNALS). The Publishing view's budgets and limits are the objectives' targets and the environment's bounds. | A page reading beyond its surface. A requirement or objective no page shows. A figure drawn in a state its objective's rule does not give. A budget that drifts from its objective. |
| Observability | Each objective's measure names the values it reads, the receipt fields they come from (each checked against the receipt's schema), the bounds that qualify an observation, and its target. Observations sit in the [ledger](capability-catalogue-observations/), held to their schema. Each names its source, environment, revision and evidence. Conformance is computed from the ledger (`node tools/slo/capability-catalogue.mjs report`), never written by hand. | An observation of something the contract does not hold. A departure this document records that the ledger does not compute, or the reverse. |

Each objective also carries its feasibility ([What is reachable](#what-is-reachable)). It gives the best figures, what the person
sees at that best, the verdict and the evidence. The test holds each verdict to the one its figures and evidence give. It
holds each figure's link to a line that holds its quote, and the table to the contract.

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
| CAT-SLO-PUBLISH | The whole catalogue in the request (CAT-CHANGE, CAT-PROPORTIONAL). | The publisher accepts `host-catalog-change.v2`: any number of changes, under a key (CAT-IDEMPOTENT). | The publisher declaration: decided 2026-12-17, not built |
| CAT-SLO-ACTIVATE, CAT-SLO-ROLLBACK | Running every fixture (CAT-PLAN, CAT-ROLLBACK). | The publisher runs `host-catalog-activation-plan.v1` and writes evidence naming its image, kernel and authority. Unchanged evidence is then reused, and a rollback checks instead of running again. | The publisher declaration: decided 2026-12-17, not built |
| CAT-SLO-PROPAGATE, CAT-SLO-COLD | Every document loaded on a pointer move (CAT-LOAD). | The readers load the index, then each document by digest on its first use. | The image's readers: the owner's decision |
| CAT-SLO-HEADROOM | Deliveries that carry the catalogue (CAT-BOUNDED). | The publication and activation rows above. Receipts carry their cost (`host-catalog-receipt.v2`). | The publisher declaration |
| CAT-SLO-UNBLOCKED | Blocking on run history (CAT-STATE). | The pages stop withholding actions for runs with no receipt. The store and the conditional pointer write keep the catalogue safe. | SFX platform |

Two targets rest on more than shape:
- The index schema bounds what an entry may hold, but not how many fixtures, calls or state names a capability has. The 2 KiB
  per capability in CAT-SLO-DISCOVER is a measured target, averaged over the index. The schema does not enforce it.
- A schema cannot bound a run's time. CAT-SLO-PUBLISH, CAT-SLO-ACTIVATE and CAT-SLO-ROLLBACK are met only when receipts show
  their cost within target.

## Measurement

- Cost, plan and fixtures come from the operations' receipts (CAT-RECEIPT), through the receipt fields each objective names.
  Memory comes from the receipts or the staging cluster's own metrics.
- Page times are observed in the web app on staging and in the desktop app, signed in, from navigation to the listed
  capabilities. No script reads the API directly to stand in for a page.
- Every observation names its source, environment and revision. One observation is a baseline, not attainment over a
  window.
- For a requirement, the newest observation of each subject decides. An objective is breached while any requirement it
  depends on is breached. Until the readers and the publisher conform, the objectives that depend on them are reported as
  breached, never as unevaluated.
- A pinned schema changes only with its digest in the contract, in the same commit.
