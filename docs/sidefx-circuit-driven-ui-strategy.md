# SideFX Circuit-Driven UI — Design and Implementation Strategy

**Status:** Proposed design baseline for review; not admitted architecture.  
**Date:** 2026-10-08  
**First vertical slice:** `authenticate-ide-user` → Circuit Explorer landing page → provider selection and inspection.

## North star

The canonical scenario blueprint defines the experience and its circuit. The UI is a replaceable provider realization; observed user actions illuminate the admitted circuit with real execution testimony. `sfx-platform` is a thin consumer/composer, not the home of hand-authored UI/UX provider implementations. UI/UX providers are developed and owned in `sfx-providers`, exposed through a versioned provider API and admitted provider bindings.

Do not confuse the blueprint (authority), a rendered diagram (projection), provider code (mechanic), and runtime telemetry (evidence). Preserve the existing Input → Event → Outcome three-frame scenario template; do not create a parallel UI scenario grammar.

## Scope and baseline experience

**Given** a successfully authenticated IDE user with an admitted session and workspace context, **when** the Circuit Explorer is opened, **then** an operable landing page is composed from four resolved provider slots and the user can navigate, select, inspect, and run an admitted circuit with observable results.

The existing `authenticate-ide-user` capability is a predecessor dependency, not something to redesign in this slice. Confirm its actual outcome contract and session handoff before wiring the landing page.

| Position | Proposed semantic responsibility | Port role | First observable outcome |
| --- | --- | --- | --- |
| Top header | Workspace identity, session context, global commands and search | `workspace-context-and-command` | Context and available commands shown |
| Left sidebar | Navigate estate, domains, capabilities and scenarios | `capability-navigation` | Selection established |
| Middle | Reveal blueprint, execute, observe and replay | `circuit-exploration-and-execution` | Selected circuit presented and action result attributable |
| Right sidebar | Contextual inspection of selected item, authority, provider, contracts and evidence | `contextual-inspection` | Selected object details shown |

These role names are **candidate vocabulary** to be reviewed against existing admitted vocabularies. Do not create new roles where equivalent admitted identities already exist. Four slots do not imply four fixed React components or exactly four physical services.

## Canonical blueprint and nested provider circuits

### Root scenario (original three-frame template)

- **Input / Given:** authenticated IDE user, admitted session, workspace context and interface-provider requirements.
- **Event / When:** open Circuit Explorer and resolve its four interface provider slots.
- **Outcome / Then:** a coherent, usable Circuit Explorer is available, with the four regions populated or explicitly disposed according to their contracts.

### Supporting scenarios (candidate circuit, not yet admitted)

1. Resolve authenticated workspace context → workspace context established.
2. Resolve admitted UI provider bindings → four provider resolutions established or explicitly held.
3. Compose Circuit Explorer → landing experience available.
4. Navigate capability estate → selected capability/scenario identity established.
5. Reveal selected scenario blueprint → canonical circuit projection available.
6. Inspect selected node/provider → contextual detail available.
7. Invoke admitted capability → execution request accepted or rejected with reason.
8. Observe execution → actual cell/edge testimony correlated to the run.
9. Replay recorded execution → recorded evidence replayed without misrepresenting it as live execution.

Each of the four UI providers has its **own** Input → Event → Outcome circuit, contract, ports, mechanics, subordinate provider dependencies, evidence and admission obligations. Provider drilldown follows the same blueprint template, recursively; it is not a special-case page architecture.

### Selection and interaction contract

A selection has stable semantic identity (capability/scenario/cell/provider), an execution context, and a source-authority digest. The central circuit and right inspector consume the same selection event; neither invents its own identity. A user action proposes a capability invocation through the governed boundary. It does not directly grant execution authority. The resulting testimony must correlate by execution/run ID and cell/semantic address where available.

## Provider ownership and deployment boundary

**`sfx-providers` owns:** hand-authored UI/UX provider code and assets (HTML/CSS/SVG/JS or framework-specific realization), provider implementation tests, package/version/digest, API handlers and provider manifests.

**Database authority owns:** page/circuit meaning, layout region responsibilities, provider slots, admissible bindings, interface contracts, asset references, selected versions and change lineage. A physical asset's content-addressed reference may be declared; copying CSS/HTML into capability meaning is not required.

**`sfx-platform` owns:** thin host shell, authentication/session handoff, generic provider loading/composition, contract enforcement at the host boundary, rendering lifecycle, and telemetry correlation. No provider-specific UI business behavior should be authored in the platform.

**SDA kernel/installed executor owns:** admitted interpretation, execution and conformance of declared capability authority; provider implementations do not become kernel authority.

### Proposed provider API (illustrative; names not yet admitted)

- `GET /ui-providers/{providerId}/manifest` → provider identity, version/digest, supported port/contract, capabilities, entrypoint/asset references, compatibility and integrity metadata.
- `GET /ui-providers/{providerId}/assets/{assetId}` → immutable content-addressed presentation assets, with safe cache policy.
- `POST /ui-providers/{providerId}/invoke` → **only if** the provider's admitted contract requires a server-side mechanic; this is not a bypass around the governed capability invocation path.

The platform resolves a declared provider slot through the existing capability circuit, validates identity/compatibility, then loads the provider. Authorization and credential boundaries remain outside arbitrary UI assets. No remote module is trusted merely because it is returned by a manifest. CSP, integrity checks, isolation and version pinning must be proven for the chosen browser-loading mechanic.

## Deterministic design/authoring process

1. **Reveal current authority:** inspect `authenticate-ide-user`, current `ui-page-home`, `ui-page-provider-profile`, existing layout/component/port vocabulary, and the actual current platform/provider boundaries. Distinguish implemented facts from proposals.
2. **Declare root experience:** exact Given/Input, When/Event, Then/Outcome and evidence of successful landing.
3. **Freeze the four region contracts:** roles, input/output shapes, selection events, loading/error states, accessibility obligations, provider requirements. Reuse admitted vocabulary.
4. **Author canonical blueprint:** scenario cells, typed edges, altitude descent, provider slots, contracts, expected testimony. Diagram must be a deterministic projection, never the authority itself.
5. **Bind one provider per slot:** begin with smallest existing provider or minimal hand-authored implementation in `sfx-providers`. Resolve physical assets by declared manifest and digest.
6. **Compose the landing page:** platform loads providers through the generic API/loader, not direct source imports from provider-specific code in `sfx-platform`.
7. **Exercise one end-to-end user path:** login → explorer → select capability → inspect provider → invoke (when permitted) → observe/replay.
8. **Prove conformance:** exact selected authority, contract closure, four region resolution, stable semantic addresses, no undeclared invocation, observable outcome, correct historical-vs-live presentation.
9. **Promote atomically:** authoring is a candidate semantic delta over stable addresses; existing atomic database writers validate and commit selected authority. Rows and JSON are projections/authoring forms, not competing sources of truth.
10. **Repeat the template:** provider drilldown and each next UI capability reuse the same scenario circuit grammar and review gate.

## Initial acceptance scenarios

| ID | Given | When | Then |
| --- | --- | --- | --- |
| L01 | Authenticated user | Opens explorer | Four region responsibilities resolve and the page is usable |
| L02 | Valid selected capability | User navigates from left | Middle and right share the exact selected semantic identity |
| L03 | Selected scenario | User drills into a cell | Corresponding lower-altitude execution/mechanic/provider circuit is revealed |
| L04 | Authorized invocation | User presses Run | Admitted execution occurs; testimony is correlated to the displayed circuit |
| L05 | No run yet | User views blueprint | Declared circuit remains visible; no fake live evidence is shown |
| L06 | Prior recorded run | User presses Replay | Recorded testimony animates distinctly from live execution |
| L07 | UI provider unavailable or incompatible | Region resolves | Explicit held/degraded disposition, no silently substituted behavior |
| L08 | Unpermitted capability | User attempts invocation | Denial is observable; provider UI cannot bypass authority |
| L09 | Provider implementation changes | New version is selected through admission | Host remains unchanged and the declared contract still conforms |

## Required design evidence and gates

- **Blueprint fidelity:** three-frame Input/Event/Outcome template and typed graph topology; no new page-specific execution grammar.
- **Composition:** four named region responsibilities and their admitted provider slots; provider loading through a generic host boundary.
- **Portability:** each UI provider independently packaged and tested in `sfx-providers`; no provider-specific implementation retained in `sfx-platform`.
- **Selection integrity:** stable semantic addresses, version/digest lineage, and consistent selection across regions.
- **Observability honesty:** no-run ≠ failed-run; schematic animation ≠ measured latency; replay ≠ live; absent testimony is labeled absent.
- **Security:** permitted-capability dispatch only, no arbitrary remote-code authority, credential isolation and browser-loading controls.
- **Change:** candidate → validate → prove → atomic selection; rollback remains possible; do not equate selected with global latest.
- **Performance:** establish a measured landing-page budget and provider-load budget; do not silently introduce slow multi-read composition.

## Explicit non-goals for first slice

No complete UI framework rewrite; no generic visual designer; no four new mandatory microservices; no global provider marketplace; no independent page-specific state machine; no attempt to solve every provider drilldown. Avoid a broad component library before the login-to-explorer scenario is demonstrably closed.

## Immediate work order

**Unit A — design identity:** produce the canonical landing-page Gherkin, typed blueprint, four provider-slot contracts and proof fixtures using the existing template. This is the next action.

**Unit B — provider seam:** inventory current UI code in `sfx-platform`, identify the smallest one-region extraction, implement the generic provider manifest/asset-loading boundary, and move that provider implementation into `sfx-providers` without changing its promised experience.

**Unit C — four-region composition:** wire all four resolved slots, with shared selection identity and explicit held/error states.

**Unit D — live circuit flywheel:** instrument navigation, drilldown, invocation and replay against the admitted semantic addresses; verify the live circuit lights up from real testimony, not animation assumptions.

**Unit E — authoring flywheel:** expose page/region/provider edits as semantic deltas through the existing atomic writers, with JSON and relational rows as lossless projections where proven.

## Decision record

**Proposed:** Circuit Explorer is the first post-login capability experience. Its four UI regions are declared provider slots. UI/UX implementations and assets belong in `sfx-providers`, exposed through a generic, governed provider-loading API. `sfx-platform` is the thin consumer/composer. Every region and provider drilldown follows the original scenario blueprint grammar. Runtime telemetry projects onto the admitted blueprint.

**Not yet proven:** existing vocabulary alignment; precise provider API contract; exact package boundaries; UI loading/security mechanics; four-region conformance; performance budgets; live operation-level telemetry coverage. None should be represented as already admitted or implemented merely because this strategy has been documented.

**Marked (2026-12-04):** The proposal that UI/UX implementations belong in `sfx-providers` does not apply to the capability experience: the product contract places it in sfx-platform's own source (2026-12-04).
