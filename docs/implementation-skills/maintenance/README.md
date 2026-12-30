# Maintenance and the API catalogue

Check the [integration register](../../integration-status.md) for the outstanding
shared engine, catalogue and owner checks before resuming an older work list.

This is an implementation guide. The [product contract](../../sla/product-contract.md) governs, through its rows
*Maintenance* and *The API catalogue*.

Every tool this work needs is a [deterministic SEJ project in Project code](../../sla/product-contract.md#every-tool-is-an-sej-project-in-project-code).
A script may only check.

Maintenance and the API catalogue are two places in the one shell, the same in the browser and the desktop app.

Use [Create an estate capability](../../maintenance/create-estate-capability.md) for a first release.
The [MongoDB walkthrough](../../maintenance/mongodb-document-store-2026-12-30.md#verify-one-document-in-maintenance)
shows how to distinguish an insert, an identical retry and an independent read in **Run it**.
To diagnose and repair an existing capability, follow the [estate capability lifecycle](../../maintenance/estate-capability-lifecycle.md).
The [Store Credential walkthrough](../../maintenance/store-credential-2026-12-30.md)
shows the evidence to retain when a live result differs from a passing fixture.

- **Maintenance** maintains the estate's circuits, one page with three ways in:
  - *In the estate* (`/circuit/maintenance`) draws the circuits a run reached.
  - *Ontology review* (`/circuit/ontology`) draws the review of the estate's declarations, replacing the eleven
    ontology screens retired on 2026-12-07.
  - *MCP catalogue* (`/circuit/mcp`) draws the estate's MCP tooling.
- **The API catalogue** (`/circuit/api-catalogue`) maintains the catalogue the API host serves: its circuits,
  every generation and the pointer, its commands and its host. Below them, its **Engineering** row has six areas,
  each one level deeper:
  - the estate's SQL objects;
  - the identity database's SQL objects;
  - Google Cloud, a tab of its own (`?area=gcp`), with the OpenTofu configuration one level under it;
  - Security, the vault (`?area=credentials`, `js/vault.js`): the platform's secrets by reference, sealed, granted,
    rotated, revoked and read for their uses, and each capability's classified fields. A value is typed once into a
    masked field and never held again; the page keeps references only;
  - the declarations, which open Maintenance;
  - sfx-api's releases.
  Pressing **Activate it** opens the publisher's live circuit in the catalogue. Follow the admitted
  run's event stream, including nested calls, with the shared run drawing. The observer can be
  collapsed without interrupting the action. It never admits a run or confirms activation.
  Only the matching receipt and verified active read establish the move.

  **Google Cloud** (`js/gcp.js`, drawn by `js/gcp-draw.js`) is the platform sfx-api runs on, managed for scale on
  one canvas: each tier's settings, Pods and cost, the findings they raise, the classes of service, the stages to
  10K users and the load test. Its strategy is `data/scale.json`; what it runs is `read-gcp-platform`'s answer, and
  the tab is drawn as that read's absence until it answers. Its pictures (a product's logo, an estate provider's
  emblem) are `data/art.json`, files under `api-catalogue/art/`, drawn by `js/art.js`.

  Its **SQL** view (`?view=sql`), one click from the top bar anywhere, works both databases the way SSMS does:
  - Object Explorer on the left, Properties on the right and Results, Messages and History under the editor. Each
    window has a splitter, hides to a dock (F8, F4, Ctrl+R) and is restored by Reset Window Layout. Shift+Alt+Enter
    makes the workspace full screen over the shell.
  - An object's whole source opens in a tab, scripted to change. F5 executes what is open or selected: Execute
    becomes the red square while it runs, which cancels it (as does Alt+Break).
  - The menu bar, toolbar and right-click menus; the grid's selection, copies and saves; the editor's zoom, find
    and replace, Go To Line, IntelliSense, F12 and Parse; the status bar's state, database, elapsed time, rows,
    line and column.
  - Its keys are `api-catalogue/data/kinds.json` `sql.commands`, chords too (Help › Keyboard Shortcuts lists
    them). The layout a person leaves is kept per device in `localStorage['sfx.api-catalogue.sql-ui']`.

Their look and logic are the sfx-website designs `circuit-maintenance` and `api-catalogue-maintenance`, at
the revision the adoption commit names. The guide is the parity design's "What the build does in sfx-platform". The designs are a reference
only: platform work never changes sfx-website. Everything both pages draw is sfx-platform's own source.

## Where the source is

- **Maintenance:** `live-circuit/circuit/workbench/`. Its page is `workbench.html` and its look `workbench.css`.
- **The API catalogue:** `live-circuit/circuit/api-catalogue/`. Its page is `api-catalogue.html` and its look
  `api-catalogue.css`.

Each folder holds its registry, contracts, data and `js/`. Each design's JSON, CSS and script logic were adopted as
they stand. **One engine draws both places:** the API catalogue's screens use Maintenance's modules for the
circuits, the camera, the lens and the change set. Every circuit, strip, reveal, fixture run, finding and repair
is drawn by the shared SEJ engine (`live-circuit/circuit/sej/`). The repair agent's dock is the engine's
`dockHtmlOf` behind the page's adapter (`api-catalogue/js/dock.js`), drawn into the shell's dock, never a dock
of the page's own. Each design's `prototype.js` became its page controller
(`js/page.js`), which:

- mounts the shell, then reads;
- holds the place in the address;
- keeps the change set in the tab's session storage;
- admits a run only on the person's word.

Both pages stand framed: the shell draws the brand, the theme and the switch between views. Neither page draws a
bar, rail or theme of its own. No panel is frozen: each page declares its panels in its look data (`panels`, the engine's panels
contract) and runs the engine's `resizable` over them after every redraw. Maintenance's are the lens beneath the canvas and the
experience board in it. The repair agent's dock is the shell's panel, never the page's.

| Page | Address query | Change set |
| --- | --- | --- |
| Maintenance | `open` (a circuit), `sel` (a part), `check` (a review check), `view`, `run` (the run it stands on) | `sessionStorage['sfx.maintenance.changes']` |
| The API catalogue | `open`, `area` (an engineering area, `area=estimate` the estimate under Google Cloud), `consumer` (a consumer's view, with `sel=case:<id>` or `sel=need:<id>`), `sel`, `area=credentials` (Security, the vault) with `sel=cred:<reference>`, `sel=use:<capability>` or `sel=cls:<capability>`, `view=lifecycle` (the Lifecycle) with `sel` (the part open) and `run` (a run it names), `view=sql` (the SQL view) with `db=identity` when its tab is on that database, `view=publish` (Publishing), `view=ready` (Readiness) | `sessionStorage['sfx.api-catalogue.changes']` for command drafts, each added command's source with its spec; its staged engineering changes in `sessionStorage['sfx.api-catalogue.engineering']`; the repair dock's SEJ edits, the sources a scene creates, the examples it learned and its repairs in `sessionStorage['sfx.api-catalogue.repairs']` (`js/vault.js` `keptEditsOf`). None of them ever holds a secret's value. The SQL view's tabs are kept nowhere: F5 runs what is typed, with nothing to stage. Only its window layout is kept, in `localStorage['sfx.api-catalogue.sql-ui']` (never full screen) |

### Opening a capability without playback

Explorer's **Open in Maintenance** link takes the selected scenario to
`/circuit/maintenance?open=<capability>&namespace=<namespace>&scenario=<scenario>&view=fixtures`.
The optional `fixture` is the saved record ID. An explicit capability without a `run`
opens from its published declaration. It needs no newest run. The unqualified estate
home and links naming a run keep their existing behavior.

The **Fixtures** tab uses the shared SEJ picker, account storage and kernel verification.
It recovers published siblings by revision and reads retained evidence only to restore
the examples. Each press of **Run fixture** starts a fresh trace. The canvas follows
the scenario that owns each step and checks the outcome on the terminal scenario.
Changing the fixture, stopping, closing the result or leaving the tab clears the trace.
Reloading reopens the selection without executing it. **Run it** remains a separate
live admission. The fixture view uses the published version, including when a change
set is staged.

## Implementation boundaries

1. **Read only what the API host publishes, through the workspace adapter.** Opening, switching, choosing and
   reloading admit no run and write nothing. Reads go two at a time: the API host answers on two kernels.
   A page stands once what it opens on is read, and never waits on the rest. In the estate draws once the run is
   read, with the circuit its address opens read first. The run's other circuits are read behind it, two at a time
   in the run's order, and each is drawn as it arrives. A chip still being read is opened by reading it then.
   The API catalogue mounts navigation and the editor before asking for workspace data. The index,
   publisher history and estate list update the mounted page independently. Keep the person's selection,
   typed fields and tab draft through those updates. A receipt can fill in history while the commands
   are loading. It cannot supply the active documents. Wait for the newest output before choosing a
   publication protocol. Measure controls, index and first list separately with
   `node --import ./tools/frontend-kernel/register.mjs tools/live-circuit/catalogue-open.mjs` against
   staging using a signed-in operator session. Use `--profile` to see static file groups and their timings.
2. **Admit a run only on the person's word**, through `POST /sfx/v1/runs`, and follow it on its event stream.
   An estate capability reads its request in the envelope its given contract names (`{ contractId, payload }`,
   `runs.js` `admissionOf`). A host capability sfx-api publishes reads its request object whole at its input's root,
   and refuses an envelope (`hostAdmissionOf`). The publisher is the exception: the host keeps the admitted input under
   its `command`, so it is admitted with the command itself. Hold each admission to a run the capability accepted,
   and read where the host places it from a run a page admitted (`workbench/admission.test.mjs`).
   The stream can end before the run does, at its session check or with its connection. `started` follows it again
   after the last cursor it carried, and takes an end frame's state as the run's end. It then reads the run until the
   estate has stored its completion. A run whose end it still cannot read is unfinished, not refused: the catalogue
   names it and asks the person to reload once it finishes (`workbench/follow.test.mjs`). Generation 30's publication
   completed while the page, having lost its stream, said it did not publish.
   - **Maintenance:**
     - Run it: the open capability, as declared, with the input the person gave it.
     - The MCP call: Run it on `call-mcp-tool`.
     - Run checks: the sample in pages, then the review kept.
     - Submit: the change set, to the estate's governed change `submit-ontology-change-set`
       (`workbench/js/submission.js`). Only what the estate committed leaves the tab. A held change, and one the
       change set has no field for, stay, saying why.
   - **The API catalogue:** Publish, Activate and Roll back, each `publish-host-capabilities`. The operator check
     is the publisher's own (`HOST_CATALOG_OPERATOR_REQUIRED`). Read again reads the selected index and the receipts
     again as queries and admits no run (decision 19).
     - For Activate and Roll back, finish reading the completed run's receipt before reading the active
       catalogue. Both can carry the full fixture suite. A publisher run with no receipt withholds nothing
       (CAT-STATE): it is drawn from its admission, writing within the delivery bound and settled past it, and the
       page reads no run history before a move. Before a move it reads the pointer again; the publisher's
       conditional pointer write refuses one whose basis moved. Publish stands on the newest receipt read.
       Confirm the run, candidate, pointer write and selected generation. Keep a missing receipt
       unconfirmed. Use the [retained timing check](../../run-circuit-performance/incremental-publication.md#where-activation-waits-december-15-2026)
       to separate verification, retention and readback time without admitting another run.
       Count a `verify-host-catalog-pair` crossing once for elapsed time and twice for coverage.
       Match both fixture ordinals against the receipt. A single-call crossing for the helper's
       own fixture still accounts for one fixture.
     - In Consumers, a shared behavior opens its command declarations. Publish carries the commands and fixtures.
       The active digest and its successful activation receipt identify the observed answers. A scene fixture may
       map to a complete wire fixture through `observation`. Large cases may use `inputDigest` and
       `expectedDigest` over the complete canonical JSON values. For one command with every case bound
       by digest, Stage fixtures from JSON validates the entire ordered list before adding any missing
       pairs to the local draft. Staging grants no run. Without a binding the page checks the first command with the scene
       input and an exact `{outcome}` answer. Keep the requirement open until all commands are active and every
       example matches. Old saved additions are ignored when restoring command drafts.
     - *Author it*, on a consumer's authored need, admits `author-capability` with `{ declaration, expectedDigest: null }` whole at the
       input's root, folds its answer in, and reads the estate's catalogue again. While `author-capability` is not served it is *Not
       available yet*.
     - A consumer's store is opened in SQL as a new query tab holding its script; nothing runs until the person's F5.
     - **Publish** computes the complete reviewed candidate locally. The newest successful publisher receipt must
       identify the active basis and advertise `host-catalog-change.v1` for a one-command add or revision to send
       just the change. **Read again** reads the receipts again; it admits no run, so it makes none. The request omits unchanged
       documents, routes and fixture fields. The page checks the candidate digest, actual writes and the change
       digest before clearing the draft. A refusal never triggers an automatic second submission.
       Batches, removals and publishers without that evidence use the complete replacement form.
       See the [publication protocol](../../run-circuit-performance/incremental-publication.md).
     - **New capability** compiles its form or imports a complete declaration with multiple scenarios.
       To prepare a file from a reviewed directory containing `capability.json` and `fixtures.json`,
       run `node --import ./tools/frontend-kernel/register.mjs tools/live-circuit/catalogue-command-file.mjs <directory> <active-digest> <output.json>`.
       Review the document digest, basis, graph and fixtures before **Add the command**.
       This stages one command without a route. Changing the basis invalidates the preview.
       **Revise its steps** replaces only the revised command's steps
       (`js/declaration.js` `revisedOf`). Untouched documents keep their original digests.
     - A revision replaces each scenario's operations and the port bindings its steps use, and nothing else: contracts,
       scenarios, edge groups, other bindings and members stand as stored, and so do kept operations and bindings, members in
       their order. The digest of the command's own closure rows becomes that of the graph it now declares, and the rows of
       what it invokes are replaced only when the editor gives them.
     - A step is an operation named `<scenario>.<name>`: `{ name, platform, configuration }` binds the port
       `<scenario>-<name>`, and `{ name, kind, configuration }` (a for-each) carries the operation's own members. A command
       of several scenarios names each step's `scenario`.
     - *Revise its steps* is offered for every command whose steps read back to its stored document exactly
       (`stepsOf`). All 50 of generation 39's commands do.
   - **The API catalogue's engineering:** Preflight or Plan and Apply, each the command its step names in
     `api-catalogue/data/commands.json`, with its request whole at the input's root (`js/engineering-runs.js`).
     The page's one step folds the run's answer in. Without an answer, that step is the design's simulation, which
     only the scene replays use. A command not published says so, and the change stays staged.
   - **Security, the vault** (`area=credentials`, `js/vault.js` `requestOf`): each request whole at the input's root.
     - *Seal it* admits `store-engineering-credential` with `{ reference, value }`.
     - *Rotate it* admits `rotate-credential` with `{ reference, value, ifMatch }`.
     - *Grant it* admits `grant-credential` with `{ reference, scope }`.
     - *Revoke it* admits `revoke-credential` with `{ reference, ifMatch }`.
     - *Run it* admits the capability as its declaration's `run.input` gives it.
     - The agent's turn that asks for a value admits `read-credential-non-disclosure`, whose answer is its refusal.
     - The masked field is emptied as its request is made. A value goes in that request and nowhere else: not the
       state, the change set, the address, a log, the SEJ, a spec, a fixture, a strip, a run, the telemetry, the dock
       or anything a model or an agent reads.
     - A command not published says so, and the value typed is dropped.
     - Opening a secret reads who used it (`read-credential-uses`) and admits nothing.
   - **Publishing** (`view=publish`, `js/publishing.js`, drawn by `js/publishing-draw.js`, both the design's whole; the store as the
     page reads it by `js/publishing-of.js`): *Read again* reads the active catalogue and the receipts again as queries and
     admits no run, and *Publish* is the page's own publication
     when what is picked is the whole change set and one command added or revised. Anything more, and Rebase, Activate and Roll
     back of a generation the design makes, says it is not available yet with the step it waits on (`publishing.json` `exception`),
     never a refusal, until the active publisher answers `host-catalog-change.v2`. Staging, ticking, opening a command, a draft, a run
     or the request admit nothing. Who is publishing is the signed-in person alone: the design's teammate and reader are
     its scenes' people. The store stands on the runs `publishing.json` `measured` names, each read by ID through its
     receipt; the page draws its own reads and its own opening time, never the design's simulated ones.
   - **Readiness** (`view=ready`, `js/readiness.js`, drawn by `js/readiness-draw.js`, both the design's; what the page has read by
     `js/readiness-of.js`): *Run* is the one thing on it that admits a run. Translate, Resolve, Add and Compose are worked out in the
     page from the active list. *Run* admits `run-objective-scenarios` (`tools/readiness/`) on the person's press, where the catalogue serves
     it, and the scenes then stand as that run left them, for that composition only. *Publish* waits on the publisher taking a whole change
     set. Until then each is drawn held, as not available yet with what the person gets then, and every scene is unverified, never passing.
     Under a stage's head, what it saves is worked out by `gainOf` from the runs read and the stage's own work; a stage that saves nothing says nothing. Its two documents
     (`data/readiness/`) are the registry's `later`: read when the view is first opened, and never an example or a recorded answer.
     What is worked out is not kept, and starts again when the pointer moves.
   - **The Lifecycle** (`view=lifecycle`, `js/lifecycle.js`, drawn by `js/lifecycle-draw.js`): *Run it* admits
     `capability-lifecycle` on the person's word, only where a published read serves it. Otherwise it says it is not
     available yet, with what it calls for.
   - **Google Cloud:** a tier's Plan admits the plan command its verb's steps name (`plan-gke-workload` for a
     scaling tier, `plan-infrastructure-change` with the tier's settings for a provisioning one), Apply its apply
     by the plan's SHA-256, and Run the load test `run-declared-load-test` (`js/engineering-runs.js` `requestOf`,
     `loadRequestOf`). The page reads the platform again after an apply. Its one step folds each answer in
     (`js/gcp.js` `planRun`, `applyScale`, `loadTest` with `ran`); without one it is the design's simulation, for
     the scene replays only. The page never lets Plan or the load test reach the step without an answer.
   - **The API catalogue's SQL view:** F5, Ctrl+E or Alt+X admits `execute-estate-sql` with what the tab holds, or
     what is selected in it, split at its GO lines into batches (`js/sql.js` `execRequestOf`). Nothing is staged
     and nothing is preflighted, as in SSMS. The run starts at once in the page (`{ exec, live }`): Execute is the
     square, the tab spins and the status bar's clock runs on the page's clock (`{ tick }`). The page records the
     run's ID once its admission answers (`{ running }`). Its answer is folded through the same model
     (`{ executed }`, `js/engineering.js` `applyChange`): SQL Server's messages, a SELECT's rows, and every object a
     batch changed, read back by its digest and recorded.
     - The square, Alt+Break and closing a running tab admit `cancel-estate-sql` with that run's ID
       (`cancelRequestOf`). The execute run's own answer then says what completed.
     - Parse admits nothing: `execute-estate-sql` has no parse-only mode yet, so its message says so.
     - *Record what's installed* admits `record-estate-sql-object`; Refresh reads the inventories and the record again.
     - A command not published says so on the Messages pane, and the query or the tab stays as it was.
     - The design's simulation of a run (`batchRun`, `msOf`, `parseOf`) is for the scene replays only.
3. **Consume declared API routes only.** What no published read carries is drawn as its absence:
   - *not read yet* for a missing read;
   - *not available yet* for a missing operation (Try it, Run it with staged changes).

   Each says why. Every one is asked of sfx-api: Maintenance's and the catalogue's in
   [the request](../../request-maintenance-backends-2026-12-07.md), and the engineering's in
   [the engineering request](../../request-api-catalogue-engineering-2026-12-08.md).
   An engineering area whose read answers no 200 is drawn as that read: its command, the code and why. It is never
   drawn as an empty area.
   A document's `unread` map names each pointer that is not read and the reason. A check never holds on a member or
   list that is unread.
4. **Ship nothing synthetic.** Neither client ships the design's estate, catalogue, scenes or illustrative history.
   The tests read the design's bundles at the pin (`docs/maintenance/design/`) and retained API evidence
   (`docs/maintenance/evidence/`). Neither client serves either.
5. **Put no words in code.** Every word is in a page's `data/surface.json` or comes from a read.
6. **Show JSON in colour, shown or typed.** This holds on both pages, and on Run analysis, which wears the same look.
   - A block or value of JSON is the coding agent's `codeOf` or `inlineOf` (`agent/js/syntax.js`). A value in a frame
     the page draws itself (its `<pre>`) is `paintOf`.
   - A field that takes JSON or SEJ is `input` with `jsonIn(D)` (`workbench/js/lens.js`): `editOf` draws its colours
     under the field as the person types. So is a run's input whose type's control is `json` (`kinds.json` `types`).
   - The profiles are read where a page's data says they are kept (`kinds.json` `languages`), through
     `agent/js/profiles.js`. No language is named in code.
   - The rules and the palette are `workbench.css`'s, for every page that links it.
   - The tests: `workbench/code-in-colour.test.mjs` and `api-catalogue/code-in-colour.test.mjs` hold every field to it.
     `code-in-colour.test.mjs` holds each page's stylesheets to every part the module draws, in both themes.

## Reads

| What | Read | Projection |
| --- | --- | --- |
| The run In the estate stands on | `run=<id>`, else the newest retained run of a capability the estate's catalogue lists (a host capability's run is none of the estate's), then its events and graphs, one graph read each marker | `workbench/js/reads.js` `runRead`, `run-of.js` |
| A circuit | `GET /sfx/v1/circuits/{id}/scenario` and `details`; one the run reached as the run selected it | `reads.js` `circuitRead`, `circuit-of.js`; `page.js` `circuitFor`, `readBehind` |
| A circuit's operations, whole | `GET /sfx/v1/circuits/{id}/operations` (`read-capability-operations`) through `/workspace/circuits/{id}/operations`, once, for the circuit the person stands on. Each call's target scenario and each for-each's collection, element paths, body, provider and bound come from it; without it they are drawn absent | `page.js` `operationsFor`, `graph-of.js` `graphOfReads` (`read.operations`), counted by `sweep-of.js` |
| A run on its circuits, for another page | the same run and circuit reads, the circuits two at a time, drawn once the run is read and again as each circuit is read; the coding agent opens it under a turn. A run that still works is drawn from the events its live stream sent (`events`), an execution that returned nothing yet ending `working` (`run-of.js` `resultOf(T, circuits, { working })`), one cache across drawings | `run-circuits.js` `runCircuits`, drawn by `estate.js` `drawEstate` |
| The catalogue | `GET /sfx/v1/circuits` | the circuits a part or a new command may name |
| A platform port on a circuit | The scenario binds the platform directly and the catalogue lists the same ID in `sidefx:platform-capabilities`. A named provider or call target keeps its own identity. | [Maintenance Platform Ports in Project code](https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project&project=92bd7bc5-e785-e683-fa3c-66a5fbed2827&view=assembly) and the [display regression](../../../live-circuit/circuit/workbench/platform-ports.test.mjs) |
| Ontology review | `GET /sfx/v1/ontology/reviews`; Run checks reads the sample | `review-of.js` with `data/review-checks.json` |
| MCP catalogue | `read-mcp-catalog`'s and `read-provider-registry`'s newest runs, then their outputs | `mcp-of.js` |
| The model roles | `analysis-read-capability-model-invocation-declaration`'s kept runs, then each output, the newest per capability | `models-of.js` |
| The experience preview's figures | the kept run `data/experience.json` names: its output and its events, read behind the page | `reads.js` `outputRead`, `eventsRead`; `evidence-of.js` |
| Capability list and repair sweep | `GET /sfx/v1/host-catalog/index?view=list` through `/workspace/host-catalog/index`. Filter locally by ID or route. Select a name or press Enter to see the operation. No documents or fixtures are needed to list capabilities. | `api-catalogue/js/publication.js` |
| Verified declaration set | `GET /sfx/v1/host-catalog/active` through `/workspace/host-catalog/active`. Open its circuit and Revise its steps still require this operator read. Verify the manifest and every document before enabling Publish. | `api-catalogue/js/publication.js` |
| The API catalogue | The newest four retained `publish-host-capabilities` outputs, starting with the latest alone. **Load older receipts** reads up to eight more at a time. A link to an older generation or a consumer waiting for activation evidence continues through the retained list as needed. | `api-catalogue/js/catalogue-of.js` and `js/page.js` |
| Publishing | The same index, the publisher's retained runs and receipts, and the change set. List the selected generation as soon as the index answers. Leave costs and evidence unread until each is available. A change requires verified declarations. | `api-catalogue/js/publishing-of.js` |
| The API catalogue's host | `GET /sfx/v1/hosted-execution/profile`; the newest completed `publish-host-capabilities` run's events; the newest completed `verify-capability-evolution` run and its receipt | `api-catalogue/js/host-of.js` |
| The API catalogue's own circuits | the estate where it lists them, else the events of the newest completed run that carries each | `api-catalogue/js/run-circuit-of.js` |
| The API catalogue's engineering | each area's reads (`kinds.json` `areas.*.reads`), routes from `data/commands.json`, through `/workspace/engineering/...`, one at a time behind the catalogue; the estate's record every page by its cursor; an object read whole when it is opened | `api-catalogue/js/engineering-of.js` |
| The estimate | `read-gcp-platform`, which Google Cloud reads already; then `read-gcp-sku-prices` once, when the estimate opens, once the active generation serves `scale.json` `bill.reads.capability` (`estimate-gcp-cost`), with the platform's region, the bill's currency and each service its prices name. Every choice is computed in the page and admits nothing | `api-catalogue/js/bill.js`, drawn by `js/estimate-draw.js`; the prices by `engineering-of.js` `pricesOf` |
| A consumer's view | The active catalogue, its activation receipt, the databases' inventories and the estate's catalogue (`GET /sfx/v1/circuits`). A need whose read has not answered is *Not read yet* | `api-catalogue/js/consumer.js`, with `data/consumers/<id>.json` |
| Shared behavior in Consumers | active commands and matching fixture observations from the activation receipt | `api-catalogue/js/publication.js`, `js/consumer.js` |
| A foundation's standing | the active manifest's commands and the activation receipt's matching observations: a foundation is verified through the declarations that provide it, never by a manifest entry of its own | `api-catalogue/js/consumer.js` `foundationEvidence` |
| The Lifecycle | the estate's catalogue and the active generation, already read, for its standings; a run it names (`run`) through the run output read, held to the lifecycle run contract | `api-catalogue/js/lifecycle.js` |
| Security | `list-credential-references` (`/engineering/credentials`) as the area's read; `read-credential-uses` (`/engineering/credentials/{reference}/uses`) when a secret is opened. Neither ever answers a value | `api-catalogue/js/engineering-of.js`, drawn by `js/vault.js` |
| The SQL view | the same reads: each database's inventory for Object Explorer, drawn as its absence until it answers; an object's source read whole when it is clicked | `engineering-of.js`; its state is `api-catalogue/js/sql.js`, drawn by `js/sql-draw.js`, with the editor's text in `js/sql-text.js` and the grid in `js/sql-grid.js` |

## Tests

Each scene of both designs replays against the page's own step:

- Maintenance's troubleshoot, compose, ontology and mcp (`workbench/scenes.test.mjs`), where every panel the page declares is drawn on
  some screen and sized by its variable alone;
- the catalogue scenes, including Publishing, declaration authoring, the coding agent, SQL, Engineering and the vault
  (`api-catalogue/scenes.test.mjs`, the screens drawn
  as the page draws them with the shell's dock, by the test helper `api-catalogue/replay.mjs`). Every panel is drawn on some screen and
  sized by its variable alone, every screen but SQL's full screen has Agent, and the dock's repairs and proofs are the engine's.

Each consumer document is held by `api-catalogue/consumer.test.mjs`: every need made one way, every step it is seen at, every store's
objects, and every command the coding agent calls (`agent/data/commands.json`) one of its makes. Where a consumer's
design names what meets each need, the document's `by` holds those names and is the only list of them: Readiness reads them there. Such a
need is made once for each name and is served once all of them are. Never choose another name for one.

The engine itself is held by `sej/sej.test.mjs`, over every kept source and every world a scene passes through: the API catalogue's,
and the engine design's own scenes and scenario graphs (`docs/maintenance/design/engine.json.gz`). It holds the vectors, the contracts,
the spec kept in step after every edit, every fixture and nested scenario run through a kernel, the sweep's routes and worked repairs,
optional inputs, the dock and estate views, and that nothing names a credential but by its reference.

What SEJ creates, and how each scene's edits build it, is `api-catalogue/sej.test.mjs`. Authoring spec first is
`api-catalogue/authoring.test.mjs`: every feature spec reads back as its own Gherkin, and every source proves itself by a fixture that
ends at a success. Every fixture ends as it expects when the engine runs it, its kernel and each call's resolution named, and nothing
caught, so a refusal is never a pass. An optional input is required neither by its tool nor of its callers.
`api-catalogue/publishing.test.mjs` holds Publishing in the page: the store projected from the active read and the receipts (each command
by its document's digest and UTF-8 size, each fixture by its digest with what it proves, the pointer's version, the runs and the runs
that ended with no receipt), the view drawn over it with the change set's command as a draft whose request holds its contract and
weighs less than the whole form, and what each run-admitting button takes. `scenes.test.mjs` holds the nine publishing scenes' ends and the six readiness scenes'.
`api-catalogue/readiness.test.mjs` holds Readiness: the design's checks on its evidence, and in the page what is served, what is held,
that nothing unrun is a pass, what *Run* sends, how its answer is taken, and that a stage saves only what it did.
`tools/readiness/scene-rules.test.mjs` holds the runner's own rules to the page's engine, tie by tie.
`api-catalogue/spec.test.mjs` holds the spec audit: every beat of every scene of the story (41 at 16186705) reaches the spec of what it touches.
`api-catalogue/security.test.mjs` holds the vault and classified data:
- a value typed is nowhere once sealed, whether the state, the change set kept, the SEJ world, a strip, the screen with its dock, or
  what a model sees;
- every credential is a reference;
- a value moves only on a person's turn;
- every credential finding is raised by its case;
- no classified input reaches a model unredacted.

The replays hold the design's own ends. They stand on the design's bundles at the pin and on the platform's own
words, look and checks. The engineering scenes stand on the design's data as each read would answer it
(`api-catalogue/design-answers.mjs`, a test helper that is never served), projected by `js/engineering-of.js`.
`api-catalogue/engineering.test.mjs` holds those answers to their contracts.

The projections are held to retained API evidence, with nothing expected typed:

| Test | Holds | Evidence |
| --- | --- | --- |
| `workbench/run-of.test.mjs` | the run and its circuits | run 321bffd5 |
| `run-graphs.test.mjs` | the graph read | run 8de5b103 |
| `workbench/mcp-of.test.mjs` | the MCP catalogue and the registry's stages | `read-mcp-catalog` run abc4af4d, `read-provider-registry` run f26cabc5 |
| `workbench/models-of.test.mjs` | the model roles and their providers | seven `analysis-read-capability-model-invocation-declaration` runs |
| `workbench/evidence-of.test.mjs` | the experience preview's figures | run 2fc04e79 |
| `workbench/submission.test.mjs` | the change set Submit sends, and the estate's answers | `submit-ontology-change-set` runs ebf1ac9b and cec8b1a5 |
| `workbench/admission.test.mjs` | each host capability admitted with its request whole | the inputs each host capability accepted and refused |
| `api-catalogue/publication.test.mjs` | authoring, merging, stale drafts and receipts | [Bootstrap evidence and procedure](../../maintenance/README.md#publishing-from-the-api-catalogue) |
| `api-catalogue/catalogue-of.test.mjs` | the API catalogue | 66 `publish-host-capabilities` receipts |
| `api-catalogue/host-of.test.mjs` | the host | the profile, runs bf2465db and e59dd518 |
| `api-catalogue/run-circuits.test.mjs` | the catalogue's own circuits | runs bf2465db and e59dd518 |
| `workbench/run-circuits.test.mjs` | a run on its circuits for another page: whole, and while it works from its live events | run 321bffd5 |
| `api-catalogue/engineering.test.mjs` | the command table, its contracts, the adapter's engineering forwards, every request a change or F5 sends, a run's answer, and each area and database unread and not published | the estate's 862 capability IDs and every engineering route's answer, 2026-12-08 |
| `workbench/review-of.test.mjs` | the review | the read of 2026-12-05 |

Reading behind the page is held by `workbench/reads.test.mjs`, for the pace and a read the person waits on going
first. `workbench/estate-unread.test.mjs` holds that a chip whose circuit is not read says so. The desktop's frame
test holds that a read reaching the desktop host before the session is verified waits for it. Live, open In the
estate on a run that reached many circuits in both apps, the desktop's as the first page of a launch. Confirm that it
stands at once, and that every circuit's details read answers and its chip draws with its outcome.

The one shell's parity check records both places in both apps (`tools/live-circuit/parity-record.mjs`).
