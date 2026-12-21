# Deterministic scenario resolution needs, 2026-12-21

Dated request. The [product contract](sla/product-contract.md) governs (*Deterministic scenario resolution*). Every need below
is met by a capability declared, published and activated from the API catalogue page, or by sfx-platform's own command,
reader, page kernel, modules or contract. Nothing here asks for a change to the API host, the SDA runtime kernel or their
images. The [project scenarios record](frontend-kernel/project-scenarios.md) says what Project code does with each, and the
[frontend kernel record](frontend-kernel/README.md#deterministic-scenario-resolution-adopted-december-21) tracks what is served
and what has been verified.

Project code (`/circuit/agent?frontend=project&project=<id>`) opens a converted project on its circuit assembly (OA2). Every
scenario and declared member is the ontology's canonical chip, and every level beneath it is a drill-down on the chip's parts.
`propose-project-scenarios` resolves each public action by rule: the resolver runs through the kernel, and a model only words
labels. The six scenes (`resolve`, `assembly`, `ambiguous`, `counterexample`, `stale` and `rules`) are the acceptance. They
replay against the page from the kept evidence until each need below is served.

The API catalogue's consumer `live-circuit/circuit/api-catalogue/data/consumers/scenario-resolution.json`, written with the
views, links each need to its use cases and beats. A requirement stays open until independently evidenced. It cannot publish or activate a declaration.

## The names

*Met by* is the id a capability is declared, published, bound and asked for under, everywhere. The coverage gate holds this
table to it. A name is no authority to run, publish, activate or change anything.

| Need | Met by | Served by | What it is |
|---|---|---|---|
| `resolve-by-rule` | `propose-project-scenarios` | sfx-platform | The coding agent's command, resolving by rule: derive, resolve, word, answer. A model words labels only, and caps nothing |
| `resolver` | `resolve-scenario-obligation` | API capability catalogue | The resolver as a versioned capability, written as SEJ, published by digest, run by the kernel and proven by its fixtures |
| `declare` | `declare-feature-obligation` | API capability catalogue | An obligation declared in its six facets, its feature spec linked by identity, stored by the estate as given |
| `bind` | `bind-feature-obligation` | API capability catalogue | A declared obligation bound to a project: its request, and each operation's ranges by the digest of their content, the capability it invokes or its adapter, and its guard |
| `retain` | `retain-scenario-identity` | API capability catalogue | An accepted or chosen identity kept by project, action and revision, read by the resolver as accepted |
| `facts` | `read-code-into-circuit` | sfx-platform | Each public action's facts beside the SEJ: its trigger, what it reaches, its effects and reads, and whether its inventory is complete |
| `observe` | `node-page` | sfx-platform | Each case pressed on each action in a sandboxed frame, setup, probes and event recorded apart, kept by the revision's digest |
| `binding-content` | `scenarios-js` | sfx-platform | `live-circuit/circuit/agent/js/scenarios.js`: each range checked by content, a moved range followed, every step claimed or kinded |
| `digests` | `project-scenarios-schema` | sfx-platform | `project-scenarios.schema.json` with the semantic and binding digests, the declared members, coverage and each unassigned range's kind |
| `verify` | `verify-scenario` | sfx-platform | `sej/js/verify-scenario.js`: each case on a scenario's circuit run through node-page, reaching its variant or standing as a counterexample |
| `assembly` | `console-layout-js` | sfx-platform | `live-circuit/circuit/console-layout.js`: the assembly of a project's chips on the estate grid, its declared calls as typed connections and its unresolved boundary, arranged apart from any run |
| `canonical-chip` | `ide-js` | sfx-platform | `live-circuit/circuit/agent/js/ide.js`: every scenario drawn as the ontology's chip, drilled down OA3 to OA8 by its parts, the facets lighting what they govern |
| `declared-calls` | `scenarios-sej-js` | sfx-platform | The scenario's SEJ written from each operation's declared ranges, call, adapter and guard, never from its position |
| `trace-overlay` | `invocation-join` | sfx-platform | A recorded run joined to the assembly by run, revision, parent visit and operation, each mismatch reported apart, drawn as an overlay |

The act `choose-obligation`, which settles an `AMBIGUOUS` action on its candidate's chip, is kept through
`retain-scenario-identity`. It is not a capability of its own.

### What each replaces

Each of these goes when its need is served, and nothing keeps the old way beside it.

| Need | Replaces |
|---|---|
| `resolve-by-rule` | The `ask` step's grouping in `docs/coding-agent/propose-project-scenarios/form.mjs`, the model's grouping request in `live-circuit/circuit/agent/js/page.js`, and `question.json`'s cap of four proposed scenarios, each tied to an event port |
| `observe` | The after-probes `live-circuit/circuit/kernel/js/project-page.js` reads before the completions are copied |
| `binding-content` | Ranges resolved by name in `live-circuit/circuit/agent/js/scenarios.js` |
| `digests` | `project-scenarios.schema.json` as it stood before this request |
| `assembly` | The estate view's membership taken only from reached executions, with one root when none is kept, in `live-circuit/circuit/console-layout.js`; and All circuits as a list beside the board |
| `canonical-chip` | The scenario card `live-circuit/circuit/agent/js/ide.js` draws as HTML of its own |
| `declared-calls` | The sequential dependency in `live-circuit/circuit/agent/js/scenarios.js`, each operation fed the one before it |

The four the catalogue serves are new. Read the whole catalogue first, and bind an existing capability where one already does
the same work, by its own id, declaring nothing twice. The other ten are sfx-platform's own: a command it already publishes,
its reader, its page kernel, its modules and a contract.

## The scenes that wait on each need

| Need | Beats | Scenes |
|---|---:|---|
| `resolve-by-rule` | 3 | `resolve`, `ambiguous` |
| `resolver` | 3 | `rules`, `resolve` |
| `declare` | 2 | `resolve`, `ambiguous` |
| `bind` | 1 | `resolve` |
| `retain` | 3 | `ambiguous`, `resolve`, `counterexample` |
| `facts` | 1 | `resolve` |
| `observe` | 3 | `counterexample`, `stale` |
| `binding-content` | 2 | `stale` |
| `digests` | 2 | `stale`, `resolve` |
| `verify` | 2 | `counterexample` |
| `assembly` | 3 | `resolve`, `assembly` |
| `canonical-chip` | 5 | `resolve`, `assembly` |
| `declared-calls` | 2 | `assembly` |
| `trace-overlay` | 4 | `assembly` |

The live verification is the owner's. Its first step starts as soon as `resolver` and `facts` are served, and each later
step starts when its need is served.

## Where each name stands in this repository, December 21

This is what sfx-platform's own source names. It does not show what the selected catalogue publishes. That readback is
recorded here once it is taken from the API catalogue page.

| Met by | Named in this repository |
|---|---|
| `propose-project-scenarios` | Its form and words (`docs/coding-agent/propose-project-scenarios/`), its request and result contracts, and the IDE's data. Published as derive, ask and answer: the model still groups, and the question still caps |
| `read-code-into-circuit` | The coding agent's reading (`docs/coding-agent/`, `agent/js/`). It answers no action's facts yet |
| `node-page`, `verify-scenario` | The frontend kernel (`kernel/js/project-page.js`) and the shared verifier (`sej/js/verify-scenario.js`). The after-probes are still read before the completions are copied |
| `scenarios-js`, `scenarios-sej-js`, `project-scenarios-schema` | `agent/js/scenarios.js` and `agent/frontend/contracts/project-scenarios.schema.json`, binding by name and feeding each operation the one before it |
| `console-layout-js`, `ide-js` | `console-layout.js` draws the ontology's chip (`wideView`) and the estate of chips (`estateView` on `estateGrid`); `ide.js` still draws each scenario as an HTML card |
| `invocation-join` | Not built |
| `resolve-scenario-obligation`, `declare-feature-obligation`, `bind-feature-obligation`, `retain-scenario-identity` | Not named |

Each catalogue capability needs a reviewed declaration and complete fixture answers. A fixture holds only when it ends in
the disposition it declares, and a twin only when it answers what its twin answers. Each also needs a successful activation
and a separate authorized live check. Opening a view, pressing a chip, a part, a call, an action, a tie or a cell admits no
run. Only Resolve scenarios, Observe again, an act or Accept does, through the existing admission.
