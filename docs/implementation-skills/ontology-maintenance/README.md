# The ontology maintenance surface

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
   subject or a setting admits no run and writes nothing. Only the person's **Run checks** reads the
   sample.
2. **Invent no API operation.** A screen that needs more than these reads gets it from sfx-api, as a
   published host capability. Write the request (see
   [the backends request](../../request-ontology-maintenance-backends-2026-12-06.md)) and show its
   absence on the screen until it is published.
3. **Write no estate-specific code.** No `ontology*.js` module names a capability, provider, term or
   check. The checks are `ontology/data/checks.json`. What the design picked to show is a parameter of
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
| `trends` | Whether a check's count is falling | none: the held review is its one point |
| `changes` | The change sets proposed to repair a finding | `cs`: a change set, none held today |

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
| A declaration in full | `GET /sfx/v1/ontology/declarations/{id}` (`read-ontology-declaration`) | `read-capability-details` | When a screen opens a declaration or capability, and for each declaration of the sample when the person runs the checks |

The review records the route its catalogue was read from. The kept reads of 2026-12-05 were read from
the estate's own catalogue route, before the backends were published.

The sample is the declarations `checks.json` names (`sample.include`), then every sixteenth catalogue
entry from the eighth. It is the owner's review's spread across the alphabet. Reading the whole catalogue
would occupy the API host for 45–90 minutes. Reading the sample took six minutes one at a time on
2026-12-05, and ten minutes two at a time on 2026-12-06, when the host was slower.

- **Ranked, two at a time.** The declaration a screen opens is read first, then the sample in the order
  the checks name it. At most two reads are in flight, because the API host serves every request on two
  kernels, one at a time each. On 2026-12-06 two at a time read eight declarations about 1.6 times
  faster than one at a time.
- **Held.** Moving between screens stays in the page (`pushState`, link and form interception), so every
  read stays held and is never read again.
- **Refusals.** A catalogue or topology read that is refused or does not finish is said in the status line.
  A refused declaration is the review's to say: the findings count what was tried and give each refusal's
  code.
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
| `ontology-kept.mjs` | Test-only: the kept reads, answered through the client's workspace adapter at the backends' routes |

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
- `desktop/test/ontology-desktop.mjs` drives the desktop in sandboxed Electron over the kept reads. Opening
  reads only the catalogue and the topology. Running the checks reads the sample in order, at most two at
  a time. Every screen draws from the same reads, in the same page, in both themes, and neither it nor
  the sections column scrolls sideways. The **Run checks** explanation opens inside the window and closes
  when the pointer leaves. A fresh declaration address reads only that declaration. Nothing is written.

### Live check

A change to reads, ranking or drawing is not done until it has run against the API host the `sfx login`
session selects, in both clients, with GET reads only. In the web app, that means the deployed
sidefx-web-staging, signed in with that session as the gateway's session cookie. In the desktop, use
the session the desktop holds.

1. Open the screens: **Ontology** from the desktop's rail, or from Explorer's header on the web. Time
   the declarations and topology reads, and confirm nothing else is read.
2. Open **Declarations**. Confirm one declaration is read, and the address names it.
3. Run the checks from **Findings**. Time the sample, count the refusals, and confirm at most two reads in
   flight.
4. Visit every screen. Confirm no read repeats, no page error is raised and nothing scrolls sideways.
5. On the web, sign out and open a screen. Confirm that signing in returns to it.

Record the result in [the dated record](../../ontology-maintenance/README.md).

## Not built yet

- **Change sets.** The `changes` screen draws a change set when one is held, and says none is held
  otherwise. Drafting, validating and submitting one into the estate's governed change wait on a
  published backend.
- **Review history.** A trend has one point, the held review. Earlier reviews wait on a published
  backend that keeps them.
- **Proposal fields.** Fields that propose a value (a classification, a term, a role) hold nothing past
  the page until a change set can hold it.
- **Declarations with no execution operation.** `read-capability-details` refuses each with 422
  `CELL_EXECUTION_FAILED`, and `read-ontology-declaration` passes the refusal through. The repair is
  the estate's procedure (sfx-api's `read-capability-details.feature`). It is written, but the estate's
  change step refuses a source of its size; see [the status note](../../ontology-maintenance/integration-status.md).
- **The whole catalogue.** The checks read a sample. Reading the whole catalogue waits on a read that
  answers the review without one read for each declaration.

[The backends request](../../request-ontology-maintenance-backends-2026-12-06.md) names each call.
