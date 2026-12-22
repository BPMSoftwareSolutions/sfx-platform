# Repository transformation needs, 2026-12-21

Dated request, revised 2026-12-22. The [product contract](sla/product-contract.md) governs (*Repository transformation*),
under the [governing principle](scenario-driven-architecture.md). Every need below is met by a capability declared, published
and activated from the API catalogue page, or by sfx-platform's own agent, models, commands, reader, page kernel, modules or
contract. Nothing here asks for a change to the API host, the SDA runtime kernel or their images. The
[Project code guide](frontend-kernel/project-scenarios.md) says what Project code does with each, and the
[frontend kernel record](frontend-kernel/README.md#repository-transformation-adopted-december-22) tracks what is served and
what has been verified.

An engineer presses five verbs in Project code (`/circuit/agent?frontend=project&project=<id>`): Transform, Verify, Publish,
Execute and Debug. The coding agent does the work behind each. The five scenes (`transform`, `verify`, `publish`, `execute`
and `debug`) are the acceptance, one canonical feature each, and every consumer of the service `repository-transformation`
holds a consumer contract. The scenes replay against the page from the kept evidence until each need below is served.

The API catalogue's consumer `live-circuit/circuit/api-catalogue/data/consumers/scenario-resolution.json`, written with the
views, links each need to its use cases and beats. A requirement stays open until independently evidenced. It cannot publish
or activate a declaration.

## The names

*Met by* is the id a need is declared, published, bound and asked for under, everywhere. The coverage gate holds this table
to it. A name is no authority to run, publish, activate or change anything.

| Need | Met by | Served by | What it is |
|---|---|---|---|
| `agent` | `transformation-agent` | sfx-platform | The engineer's agent: Transform, Verify and Publish run in the agent loop under the engineer's authorization, each turn held to the contract it produces, only a choice no case can decide brought back |
| `models` | `inference-model` and `wording-model` | sfx-platform | The inference model chooses one default and justifies it with case evidence. The wording model labels settled scenarios. Neither can authorize a draft or publish it |
| `resolve-by-rule` | `propose-project-scenarios` | sfx-platform | The coding agent's command, run within Transform: derive, observe, bind, resolve, infer, account, word and answer, the rule deciding every disposition and nothing capping the scenarios |
| `resolver` | `resolve-scenario-obligation` | API capability catalogue | The resolver as a versioned capability, written as SEJ, published by digest, run by the kernel and proven by its fixtures |
| `declare` | `declare-feature-obligation` | API capability catalogue | An obligation declared in its six facets, its feature spec linked by identity, stored by the estate as given; a feature the agent drafted is declared this way when the engineer publishes |
| `bind` | `bind-feature-obligation` | API capability catalogue | A declared obligation bound to a project from a revision on: its request, and each operation's ranges by the digest of their content, the capability it invokes or its adapter, and its guard |
| `retain` | `retain-scenario-identity` | API capability catalogue | A published or chosen identity kept by project, action and revision, read by the resolver as accepted |
| `facts` | `read-code-into-circuit` | sfx-platform | Each public action's facts beside the SEJ: its trigger, what it reaches, its effects and reads, and whether its inventory is complete |
| `observe` | `bound-kernel` | sfx-platform | Select the kernel by the project binding. Record setup, event and probes separately and keep the observations against their revision. The drawing example uses `node-page` |
| `binding-content` | `scenarios-js` | sfx-platform | `live-circuit/circuit/agent/js/scenarios.js`: each range checked by content, a moved range followed, every step traced to a responsibility before Transform completes, and each selected component's original lines answered at the imported commit (`component-source.v1`) |
| `digests` | `project-scenarios-schema` | sfx-platform | `project-scenarios.schema.json` with the semantic and binding digests, the declared members, coverage and each unassigned range's kind |
| `verify` | `verify-scenario` | sfx-platform | `sej/js/verify-scenario.js`: each case on a scenario's circuit run through its kernel, reaching the outcome it declares, failures included; one that misses it fails |
| `publish` | `publish-project-scenarios` | sfx-platform | The coding agent's command for Publish: on the engineer's one approval, each drafted feature declared, each identity retained, and the features and their circuits stored in cloud storage by digest; a revision whose meaning is unchanged stores only its binding |
| `execute` | `run-scenario-circuit` | sfx-platform | Execute project input or isolated fixtures through the integrated circuit's bound kernels. Stream provider visits with the corresponding UI or terminal events. Keep every case and its comparison, including failures |
| `project-files` | `sej-editor` | sfx-platform | Resolve project paths, source spans, completions, working digests and kernel frames through the same scenario and invocation identities |
| `assembly` | `console-layout-js` | sfx-platform | `live-circuit/circuit/console-layout.js`: the assembly of a project's chips on the estate grid, its declared calls as typed connections and its band of what is left to decide, arranged apart from any run |
| `canonical-chip` | `ide-js` | sfx-platform | `live-circuit/circuit/agent/js/ide.js`: every scenario drawn as the ontology's chip, drilled down by its parts (OA3 to OA6, then OA8) and never into a mechanic circuit, the facets lighting what they govern, any part pressed showing its responsibility, SEJ and original lines beside the case's result, the next verb on it |
| `declared-calls` | `scenarios-sej-js` | sfx-platform | The scenario's SEJ written from each operation's declared ranges, call, adapter and guard, never from its position |
| `trace-overlay` | `invocation-join` | sfx-platform | A fixture's or an executed run joined to the assembly by run, revision, parent visit and operation, each mismatch reported apart, drawn as an overlay, and an executed run's application or terminal output shown beside its circuit, tied to the same run |

The act `choose-obligation`, which settles an `AMBIGUOUS` action on its candidate's chip, is kept through
`retain-scenario-identity`. It is not a capability of its own, and it is the one decision the engineer makes.

### What each replaces

Each of these goes when its need is served, and nothing keeps the old way beside it.

| Need | Replaces |
|---|---|
| `agent` | The steps Project code lists as unassigned for the engineer, and the scenarios the engineer accepts one by one |
| `resolve-by-rule` | The `ask` step's grouping in `docs/coding-agent/propose-project-scenarios/form.mjs`, the model's grouping request in `live-circuit/circuit/agent/js/page.js`, `question.json`'s cap of four proposed scenarios, each tied to an event port, and the press that proposes scenarios |
| `observe` | The after-probes `live-circuit/circuit/kernel/js/project-page.js` reads before the completions are copied |
| `binding-content` | Ranges resolved by name in `live-circuit/circuit/agent/js/scenarios.js` |
| `digests` | `project-scenarios.schema.json` as it stood at `4e23e6be` |
| `assembly` | The estate view's membership taken only from reached executions, with one root when none is kept, in `live-circuit/circuit/console-layout.js`; and All circuits as a list beside the board |
| `canonical-chip` | The scenario card `live-circuit/circuit/agent/js/ide.js` draws as HTML of its own |
| `declared-calls` | The sequential dependency in `live-circuit/circuit/agent/js/scenarios.js`, each operation fed the one before it |

The four the catalogue serves are new. Read the whole catalogue first, and bind an existing capability where one already does
the same work, by its own id, declaring nothing twice. The other fifteen are sfx-platform's own: its agent and the models it
binds, the commands it publishes, its reader, its page kernel, its modules and a contract.

## The scenes that wait on each need

From the design's needs, beat by beat.

| Need | Beats | Scenes |
|---|---:|---|
| `agent` | 6 | `transform`, `verify`, `publish`, `debug` |
| `models` | 2 | `transform` |
| `resolve-by-rule` | 3 | `transform` |
| `resolver` | 3 | `verify`, `transform` |
| `declare` | 2 | `publish` |
| `bind` | 2 | `transform`, `publish` |
| `retain` | 2 | `transform`, `publish` |
| `facts` | 1 | `transform` |
| `observe` | 2 | `transform`, `publish` |
| `binding-content` | 7 | `publish`, `verify`, `debug` |
| `digests` | 2 | `publish` |
| `verify` | 5 | `verify`, `debug` |
| `publish` | 3 | `publish` |
| `execute` | 12 | `execute`, `debug` |
| `project-files` | 16 | `transform`, `verify`, `publish`, `execute`, `debug` |
| `assembly` | 2 | `transform` |
| `canonical-chip` | 16 | `transform`, `execute`, `verify`, `debug` |
| `declared-calls` | 2 | `execute` |
| `trace-overlay` | 12 | `execute`, `debug` |

The live verification is the owner's. Its first step starts as soon as `agent`, `resolver` and `facts` are served, and each
later step starts when its need is served.

## Where each name stands in this repository, December 22

This is what sfx-platform's own source names. It does not show what the selected catalogue publishes. That readback is
recorded here once it is taken from the API catalogue page.

| Met by | Named in this repository |
|---|---|
| `transformation-agent`, `inference-model`, `wording-model` | Not built. The coding agent's turn for Transform, Verify and Publish, and the models it binds, go in `docs/coding-agent/transformation-agent/` |
| `propose-project-scenarios` | Its form and words (`docs/coding-agent/propose-project-scenarios/`), its request and result contracts, and the IDE's data. Published as derive, ask and answer at generation 101, its twin at 102: the model still groups, and the question still caps |
| `read-code-into-circuit` | The coding agent's reading (`docs/coding-agent/`, `agent/js/`). It answers no action's facts yet |
| `bound-kernel`, `verify-scenario` | The frontend kernel (`kernel/js/project-page.js`) and the shared verifier (`sej/js/verify-scenario.js`). The after-probes are still read before the completions are copied |
| `scenarios-js`, `scenarios-sej-js`, `project-scenarios-schema` | `agent/js/scenarios.js` and `agent/frontend/contracts/project-scenarios.schema.json`, binding by name and feeding each operation the one before it |
| `console-layout-js`, `ide-js` | `console-layout.js` draws the ontology's chip (`wideView`) and the estate of chips (`estateView` on `estateGrid`); `ide.js` still draws each scenario as an HTML card |
| `publish-project-scenarios`, `run-scenario-circuit`, `sej-editor`, `invocation-join` | Not built |
| `resolve-scenario-obligation`, `declare-feature-obligation`, `bind-feature-obligation`, `retain-scenario-identity` | Not named in the selected catalogue on December 21 |

Each catalogue capability needs a reviewed declaration and complete fixture answers. A fixture holds only when it ends in
the outcome it declares, and a twin only when it answers what its twin answers. Each also needs a successful activation
and a separate authorized live check. Opening a view, pressing a chip, a part, a call, an action, a tie or a cell admits no
run. Only the engineer's verbs (Transform, Verify, Publish, Execute, Debug) and the one choice do, through the existing
admission.
