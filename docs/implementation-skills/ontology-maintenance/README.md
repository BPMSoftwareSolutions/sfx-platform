# The ontology maintenance surface

**Historical record.** These eleven screens were retired on 2026-12-07. Maintenance's Ontology review
(`/circuit/ontology`) replaced them; read the [maintenance skill](../maintenance/README.md). Their code is gone, and
this guide no longer describes the product.

Implementation guide. The [product contract](../../sla/product-contract.md) governs
(its row *Ontology maintenance*).

The ontology maintenance surface reviews the estate's declarations as one ontology. It finds the
defects that the [owner's review of 2026-12-05](../../analysis/Review%20of%20the%20estate%20ontology.md)
found, and it lets a person walk each finding to the declaration, provider, term, capability family or
relationship it is about. It has eleven screens. Its look is the sfx-website design
`designs/ontology-maintenance` at `1ddef256`, which is a design reference only: platform work never
changes sfx-website. Everything the surface draws is sfx-platform's own source, served by both clients.

## Implementation boundaries

1. **Read only what the API host publishes.** The surface reads the estate through the backends
   sfx-api publishes for it, by the client's workspace adapter, and nothing else (see *Reads*). Opening a screen, moving between screens, choosing a
   subject or a setting admits no run and writes nothing. Only the person's **Run checks** starts runs:
   the sample, read a page at a time, then the review kept (see *Runs*).
2. **Invent no API operation.** A screen that needs more than these reads gets it from sfx-api, as a
   published host capability. Write the request (see
   [the backends request](../../request-ontology-maintenance-backends-2026-12-06.md)) and show its
   absence on the screen until it is published.
3. **Write no estate-specific code.** No `ontology*.js` module names an estate capability, provider, term
   or check. The host capabilities the screens call are named once, in `READS` and `RUNS`. The checks are `ontology/data/checks.json`. What the design picked to show is a parameter of
   the engine, never data.
4. **Put no words in code.** Every word a screen says is in `ontology/data/surface.json` or comes from a
   read.
5. **Ship nothing synthetic.** The kept evidence is in `docs/ontology-maintenance/evidence/`, read only
   by the tests through `ontology-kept.mjs`. Neither client serves it, and the contract suite checks that.
   The surface holds no change set until one can be read from the API host. A trend draws only the
   review that is held, as its one measured point. The design's illustrative history is not shipped.
6. **Type no expected value in a test.** The tests take what they expect from the kept reads, the
   design's documents laid out from the same reads, and the surface's own data.

## The screens

`/circuit/ontology` opens the findings. Each screen has its own address,
`/circuit/ontology/<screen>`. A screen's settings are its address query.

| Screen | What it answers | Subject it opens |
|---|---|---|
| `findings` | What is wrong with the estate, worst first | `f`: a check, worst finding first |
| `explorer` | How a capability connects, hop by hop | `obj`: a capability |
| `declarations` | One declaration at each of its five levels | `decl`: a declaration a finding names |
| `classification` | Where each capability belongs | none |
| `providers` | Which provider each declaration binds | `prov`: a provider a finding names |
| `relationships` | Which capability calls which | `rel`: a called capability |
| `vocabulary` | The status words and actors the estate uses | `term`: a term |
| `generations` | Capability families kept as `-vN` IDs beside definition generations | `family`: a family |
| `consistency` | Whether one capability's levels agree | `cap`: a capability |
| `trends` | Whether a check's count is falling | none: the reviews kept for the person, then the held one |
| `changes` | The change sets proposed to repair a finding | `cs`: a change set kept for the person |

A screen offers its subjects through a control. The first subject offered opens until the person picks
another. Once a subject is open, the address names it (`history.replaceState`). A finding that later
reads make worse never moves the screen to another subject, and never reads that one too.

### In both clients

- **Browser.** `web-assets.mjs` serves the page at every screen's address, its modules, `ontology.css`
  and every file `ontology/registry.json` registers, at `/circuit/ontology/<file>`. `ontology` is a
  reserved circuit slug. `deploy/frontend/prepare.mjs` copies the registry into the gateway image, and a
  change under `live-circuit/circuit/ontology/` starts the frontend deploy. Explorer's header links to
  the findings. Each screen is behind sign-in, and signing in returns to the screen asked for, with its
  settings (`access-policy.mjs`). The image build checks both.
- **Both, every time.** A change to the screens ships to the web app and the desktop together. It is
  done only when the frontend deploy has run and the change is checked signed in on
  sidefx-web-staging, as well as in the desktop. A push whose commit message carries the token that
  skips CI ships nothing to the web app.
- **Desktop.** The rail's **Ontology** view holds the page in a sandboxed frame. The frame loads when the
  view is first shown after the session is verified, is locked to `/circuit/ontology/<screen>`, and is
  cleared with the workspace. `desktop/src/server.mjs` serves `ontology.html` at every screen's address.
- **Theme.** The page wears the console's theme (`sfx.console.theme`).
- **Explanations.** A block's explanation (`.om-pop`) is not displayed until what it explains is pointed
  at or focused. `ontology.js` then opens it below that, or above when the window has no room below,
  and always inside the window, so no screen scrolls sideways and the sections column cuts off none.

## Reads

The screens read only the backends sfx-api publishes for them. Each is a host capability in the
API host's catalog, and each passes the estate's own answer through. `READS` in `ontology-review.js`
names them. The client reads each at the same path under `/workspace`, and the adapter
(`clients/api/workspace.mjs`) holds each to the contract of the estate read it passes through.

| Read | Backend | Passes through | When |
|---|---|---|---|
| The declarations | `GET /sfx/v1/ontology/declarations` (`list-ontology-declarations`) | the catalogue (`list-capabilities`) | Once, when the surface opens |
| The estate topology | `GET /sfx/v1/ontology/topology` (`read-ontology-topology`) | `read-estate-execution-topology` | Once, when the surface opens |
| A declaration in full | `GET /sfx/v1/ontology/declarations/{id}` (`read-ontology-declaration`) | `read-capability-details` | When a screen opens a declaration or capability |
| The reviews kept for the person | `GET /sfx/v1/ontology/reviews` (`list-ontology-reviews`) | the six newest kept by `keep-ontology-review` | Once, when Quality trends first opens |
| The change sets kept for the person | `GET /sfx/v1/ontology/change-sets` (`list-ontology-change-sets`) | the newest keep of each, by `keep-ontology-change-set` | Once, when Change sets first opens |
| A change set in full | `GET /sfx/v1/ontology/change-sets/{runId}` (`read-ontology-change-set`) | the change set that run kept; 404 `ONTOLOGY_CHANGE_SET_NOT_FOUND` for any other run | When Change sets opens it |

The review records the route its catalogue was read from. The kept reads of 2026-12-05 were read from
the estate's own catalogue route, before the backends were published.

- **Ranked, two at a time.** The declaration a screen opens is read first. At most two reads are in
  flight, because the API host serves requests on a few kernels, one at a time each. On 2026-12-06 two at
  a time read eight declarations about 1.6 times faster than one at a time.
- **Held.** Moving between screens stays in the page (`pushState`, link and form interception), so every
  read stays held and is never read again.
- **Refusals.** A read that is refused or does not finish is said in the status line, with its code
  wherever the answer carries it. A refused declaration is the review's to say: the findings count what was
  tried and give each refusal's code.
- **Kept reviews.** Quality trends draws each kept review that holds to the review contract
  (`$defs/review`) and whose read names a real time, oldest first, each once, then the held review. It says
  how many it leaves out.
- **Change sets.** Change sets offers the change sets the list names, newest first, and draws the one it
  opens once that one is read and holds to `change-set.schema.json`. **Run validation** and **Submit for
  approval** are disabled: the SideFX API does not publish them yet.

## Runs

Only the person's **Run checks** starts runs, through `POST /workspace/runs`. `RUNS` in
`ontology-review.js` names them.

| Run | Host capability | What it is asked | What it answers |
|---|---|---|---|
| A page of the sample | `read-ontology-declaration-set` | `capabilityIds`: up to 8, in the sample's order; `sets`: `SETS`, the 13 result sets the review reads | Each declaration as its details read answers it, cut to those sets, or its refusal's status and code |
| The review | `keep-ontology-review` | `review`: the review the page laid out | `KEPT` and the review as sent, or `REFUSED` and a code |

The sample is the declarations `checks.json` names (`sample.include`), then every sixteenth catalogue
entry from the eighth. It is the owner's review's spread across the alphabet.

- **Pages, two runs at a time.** The sample is read in pages of 8, the most a run reads, in the order the
  checks name it. At most two runs are in flight. A run of 16 overran the API host's bookkeeping kernel on
  2026-12-06, and runs of 8 completed (sfx-api's `read-ontology-declaration-set.feature`). A declaration
  a screen has opened is not asked for again.
- **Followed.** Each run is followed on its events (`/workspace/runs/{id}/events/stream`) until
  `run.exited`. Its output is then read. A run that ends otherwise, or a page it refuses, leaves its
  declarations unread. The status line says how many, with the code, and **Run checks** reads them again.
- **Kept.** When every page is read, one more run keeps the review. A review missing part of the sample is
  not kept. A keep that is refused is said with its code.
- **Status.** The status line says what is being read. The view is `aria-busy` while a read is in flight.

## The files

| File | Role |
|---|---|
| `ontology.html`, `ontology.css` | The frame: bar, sections, status line and page, inside one form |
| `ontology.js` | The controller: reads, the held state, the sample, drawing, in-page navigation, subject pinning |
| `ontology-review.js` | The engine: the review and what each screen draws of it, projected from the reads |
| `ontology-scope.js` | A screen's scope: its reads, projections, inputs from the address, and control records |
| `ontology-data.js` | Loads every registered document and holds it to its contract |
| `ontology/registry.json` | Every document and contract the surface serves |
| `ontology/contracts/*.schema.json` | The review, subject, graph, open-subject, change-set, checks, surface and registry contracts |
| `ontology/data/checks.json` | The checks, their rules and the sample |
| `ontology/data/surface.json` | The bar, the sections and every word |
| `ontology/data/pages/*.json` | The eleven screens, in the console's workspace grammar |
| `ontology/data/blocks/*.json` | The surface's block types (`om-*`) |
| `ontology-kept.mjs` | Test-only: the kept reads and the later backends' kept answers, answered through the client's workspace adapter at the backends' routes, and the runs Run checks starts, answered from the same evidence |

The pages use the console's grammar (`console-blocks.js`, `console/contracts/workspace.schema.json`).
The surface added three things to the grammar, and the console draws exactly as it did without them:

- a text input's `from`, the source whose first subject it opens when the address names none, and a
  `default` that may be a reference read once every other input is set;
- a text treatment's `except`, values its words may not be;
- `links` in `withBlocks`, the relative addresses another page's links may take.

## Tests

```sh
node --test live-circuit/circuit/ontology-*.test.mjs
cd desktop && npm run verify:ontology
```

- `ontology-review.test.mjs` ties the engine out against the design: projected from the kept reads,
  every document a screen draws is the one the design laid out from the same reads. It also holds the
  sample and the subjects each screen offers.
- `ontology-scope.test.mjs` builds every screen's scope as both clients build it, before and after the
  sample.
- `ontology-contracts.test.mjs` holds every registered document to its contract and checks what is
  served.
- `desktop/test/ontology-desktop.mjs` drives the desktop in sandboxed Electron over the kept reads and the
  later backends' kept answers. Opening reads only the catalogue and the topology. Running the checks starts
  a run for each page of the sample, in order, at most two at a time, asked for `SETS`, then one run that
  keeps the review the page laid out; the page reads no sample declaration itself. Quality trends and
  Change sets read their lists once, and Change sets the change set it opens. Every screen draws from the same reads, in the same page, in both themes, and neither it nor
  the sections column scrolls sideways. The **Run checks** explanation opens inside the window and closes
  when the pointer leaves. A fresh declaration address reads only that declaration. Nothing is written.

### Live check

A change to reads, ranking or drawing is not done until it has run against the API host the `sfx login`
session selects, in both clients, with GET reads only but for **Run checks**, which starts runs and keeps a review in the person's own run history. In the web app, that means the deployed
sidefx-web-staging, signed in with that session as the gateway's session cookie. In the desktop, use
the session the desktop holds.

1. Open the screens: **Ontology** from the desktop's rail, or from Explorer's header on the web. Time
   the declarations and topology reads, and confirm nothing else is read.
2. Open **Declarations**. Confirm one declaration is read, and the address names it.
3. Run the checks from **Findings**. Time each run and the sample, count the refusals, and confirm at
   most two runs in flight and that the review is kept.
4. Open **Quality trends** and **Change sets**. Confirm each reads its list once, and that Change sets reads
   the change set it opens.
5. Visit every screen. Confirm no read repeats, no page error is raised and nothing scrolls sideways.
6. On the web, sign out and open a screen. Confirm that signing in returns to it.

Record the result in [the dated record](../../ontology-maintenance/README.md).

## Not built yet

- **Drafting a change set.** sfx-api publishes `keep-ontology-change-set`, which keeps a draft as a run's
  output, but no screen composes a change set from what a person proposes. The design's **Save draft**
  only opens a change set its illustrative data already held. Composing one is the screens' work.
- **Validating and submitting a change set.** Neither is published. sfx-api records submission as
  `submit-ontology-change-set`, through the estate's governed change, not built.
- **Proposal fields.** Fields that propose a value (a classification, a term, a role) hold nothing past
  the page until a change set can hold it.
- **Declarations with no execution operation.** `read-capability-details` refuses each (422
  `CELL_EXECUTION_FAILED` through `read-ontology-declaration`; `FAILED` with the same code in a
  declaration-set run). sfx-api records the repair as made through its catalog capability
  `apply-estate-sql-change`, not built yet.
- **The whole catalogue.** The checks read a sample of 68, nine runs. The whole catalogue would be 108 runs
  of 8.

[The backends request](../../request-ontology-maintenance-backends-2026-12-06.md) names each call.
