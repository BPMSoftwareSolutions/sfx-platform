# Request: backends for the ontology maintenance screens

Dated record, 2026-12-06. Addressed to sfx-api, which owns the API host's
declared interface and its published host capabilities.

Status, end of 2026-12-06: calls 1 and 2 are published, and the screens use
them. Of call 3, the reads and keeping a draft are published. Validating and
submitting are not ([the record](ontology-maintenance/README.md#on-the-runs-and-kept-reads-2026-12-06)).

- **Call 1** is the run `read-ontology-declaration-set` (catalog generation 19).
  It reads up to 8 declarations, cut to the result sets asked for. **Run checks**
  admits one run per page of the sample, at most two in flight.
- **Call 2** is the run `keep-ontology-review`, which keeps the review as its
  output, and the read `GET /sfx/v1/ontology/reviews`, which lists the newest
  six kept for the caller. Run checks keeps each review it completes. Quality
  trends reads the list when it opens.
- **Call 3:** `GET /sfx/v1/ontology/change-sets` lists the change sets kept for
  the caller, and `GET /sfx/v1/ontology/change-sets/{runId}` reads one. The
  Change sets screen reads both. `keep-ontology-change-set` keeps a draft, but no
  screen composes one yet; that is sfx-platform's work. Validate and submit are
  not published. sfx-api will say when the submit contract is live.

Earlier the same day:

- sfx-api published `list-ontology-declarations`
  (`GET /sfx/v1/ontology/declarations`), `read-ontology-declaration`
  (`GET /sfx/v1/ontology/declarations/{id}`) and `read-ontology-topology`
  (`GET /sfx/v1/ontology/topology`). They are in catalog generation 14
  (sfx-api `13ada6c`), active on staging without a host restart. Each passes
  the estate's answer through.
- The screens read only these three. On staging through the desktop's session,
  the declarations matched `/circuits` entry for entry (862). One declaration
  matched `/circuits/{id}/details` apart from `readAt`. A refused declaration
  kept its 422 and code
  ([the record](ontology-maintenance/README.md#on-the-published-backends-2026-12-06)).
- sfx-api offers to build call 1 as a run the person starts, and call 2 as that
  run's kept output. Where change-set drafts are kept, and whether submitting
  one is a request in the estate's lifecycle, is still the owners' to decide.
- The 8 refused declarations remain refused. The repair of the estate's details
  reading is written, but the estate's change step refuses a source of its
  size. That decision is the owner's
  ([status note](ontology-maintenance/integration-status.md)).

Each section says what a screen shows until its call is published.

## Why now

sfx-api's `features/README.md` records directions 20–22 of 2026-12-05. The
maintenance screens' backends are host capabilities published to the host's
catalog store, and sfx-platform implements the screens. It also says: "Their
backends are published host capabilities, each with its own feature once
sfx-platform's screens name their calls." This request names them.

The screens are at `/circuit/ontology/<screen>` in both clients. They are built
from sfx-website's design `designs/ontology-maintenance` (`1ddef256`) and the
owner's review of 2026-12-05. The
[implementation guide](implementation-skills/ontology-maintenance/README.md)
describes them.

## What the screens called when this was written

All three were the estate's capabilities, read through the client's workspace
reads. The published backends now pass the same answers through. The screens lay the review out themselves
(`live-circuit/circuit/ontology-review.js`), from checks that are platform
data (`ontology/data/checks.json`).

| Call | Operation | When |
|---|---|---|
| `GET /sfx/v1/circuits` | `list-capabilities` | When the surface opens |
| `GET /sfx/v1/estate-execution/topology` | `read-estate-execution-topology` | When the surface opens |
| `GET /sfx/v1/circuits/{id}/details` | `read-capability-details` | When a screen opens a declaration, and for each declaration of the sample when the person runs the checks |

Measured from the kept reads of 2026-12-05 (`api-staging.sidefx.io`, one read
in flight, `docs/ontology-maintenance/evidence/2026-12-05/reads.json`):

- the catalogue: 862 entries, 892,512 bytes;
- the topology: 105,702 bytes;
- the details: 70 reads, 62 `READ` and 8 refused with 422
  `CELL_EXECUTION_FAILED`. Of 68 timed reads, the fastest took 3.2 s, the
  median 5.0 s, the 90th percentile 5.9 s and the slowest 19.9 s; together
  they took 361 s. The answers totalled 18.1 MB, with a median of 197 KB.

On 2026-12-06 the screens ran against the same host from the desktop, two reads
in flight. The sample of 68 took 621 s. A read took a median of 15.7 s and at
most 39.9 s, and the same 8 were refused. A lone read took 10.6–26.8 s that
day. Eight declarations took 91.5 s two at a time, against 137.6–153.7 s one
at a time ([the record](ontology-maintenance/README.md#live-2026-12-06)).

The 8 refusals are the declarations whose reading has no execution operation.
`read-capability-details.feature` in sfx-api already holds that repair, so this
request does not repeat it.

## The platform rule every call must keep

The [product contract](sla/product-contract.md#invariants-enforcement-and-evidence)
(*Read purity*) requires that opening, refreshing or selecting admits zero runs
and causes zero domain mutations. A call a screen makes when it opens must
therefore be a published read: an interface operation the active catalog adds
(serve-api-request). A call made on a person's explicit action may admit a run
through the front door (`POST /sfx/v1/runs`). The screen then follows that run
on its events.

## Calls the screens need

### 1. The declarations a review reads, in one call

**Screen:** Findings, on **Run checks** (an explicit action).

**Today:** the client reads one declaration at a time, at most two in flight,
because the API host serves every request on two kernels. The checks read a
sample of 68: the declarations the checks name, then every sixteenth catalogue
entry. The owner's review put the whole catalogue at 45–90 minutes of the API
host's time. The findings screen labels the figures that come from the
sample, so they read as indicative.

**Needed:** the declarations of the whole catalogue (or of a named set),
answered without one request per declaration and without holding the request
kernels for the duration. It could be a paged read of many declarations, or a
run the person starts.

**What it answers:** either form works for the screens:

- **the estate's answers, passed through:** each declaration as
  `capability-details.v1`, with each refusal's status and code. The screens
  need no change beyond the call.
- **the review, answered by the host:** what `ontology-review.js` makes of the
  reads today, in the shape `ontology/contracts/review.schema.json` declares.
  The checks would then be declared beside the backend, not in the client.

The choice is open question 2 in `read-capability-details.feature`. One fact
bears on it. A change set's rule that warns or blocks a future declaration
(call 3) can be enforced only where declarations are published. The checks
that rule uses would have to be declared there as well.

### 2. Earlier reviews

**Screen:** Quality trends, when it opens. It is a read.

**Today:** a trend draws one point, the review held in the page. It says that
earlier reviews need a review history the API host does not publish yet. The
design's history is illustrative and is not shipped.

**Needed:** a read that lists the reviews kept for an environment, newest
first, up to six, as the trend's span offers. Each review would carry:

- when it was read and which catalogue generation it read;
- how many declarations it tried and read, and each refusal's code;
- each check's finding count.

Something must also keep a review when the checks run. If call 1 is a run,
the run's retained output could be the kept review, listed through
`list-retained-runs` narrowed to that capability.

### 3. Change sets

**Screen:** Change sets, and every screen whose finding opens one.

**Today:** the screen says that no change set is held. Fields that propose a
value (a classification, a term, a provider's role) hold nothing past the page.

**Needed:**

| Call | Trigger | What it does |
|---|---|---|
| List change sets | When the screen opens (a read) | The change sets proposed for this estate, each with its finding, subject, status and author |
| Read a change set | When one is opened (a read) | One change set, in the shape `ontology/contracts/change-set.schema.json` declares |
| Save a draft | The person's action | Keeps the person's proposed changes, with each change's current and proposed value |
| Validate | The person's action | Evaluates the change set's checks against the proposed declarations, and answers each check's result |
| Submit | The person's action | Hands the change set to the estate's governed change. The estate owns every transition after that. |
| Prevent recurrence | Part of submit | Registers the change set's rule (warn or block) for future declarations at publication |

Which component keeps a draft, and whether submission is a request in the
estate's lifecycle (the
[product contract](sla/product-contract.md#canonical-request-and-feature-lifecycle)),
is the owners' to decide. The screens need the calls, not a particular store.

## Until each call is published

When this was written, the screens kept reading the three published reads.
Run checks read the sample. A trend drew only the held review. The Change sets
screen said that no change set was held. None of these was shown as a failure
of the API host. Since calls 1 and 2 and call 3's reads were published, only
**Run validation** and **Submit for approval** wait. Both are disabled.
