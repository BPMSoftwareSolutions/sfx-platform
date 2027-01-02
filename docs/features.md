# Gherkin features

[Documentation index](README.md) · [Scenario-driven architecture](scenario-driven-architecture.md) · [Product contract](sla/product-contract.md)

Follow a behavior to its checked-in feature. The files under each application describe
its scenarios. The conversion designs and retained test inputs have their own sections.
For publication status and observed results, consult the corresponding guide and run evidence.

## Explorer

- [Replay a recorded run in Explorer](../live-circuit/circuit/replay-estate-run.feature) · [Open the canonical feature in Project code](https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project&project=38421149-a920-d711-d74f-0a2a346d3329&view=assembly)

## Project code and the shell

- [Run an SEJ project in Project code](../live-circuit/circuit/agent/frontend/data/interface/run-page.v1.feature)
- [Build and run the software from a source run](../live-circuit/circuit/agent/frontend/data/interface/run-project.v1.feature)
- [Start a project in Project code](../live-circuit/circuit/agent/frontend/data/interface/start-project.v1.feature)
- [Read a project file as SEJ JSON or as a circuit](../live-circuit/circuit/agent/frontend/data/interface/view-project-file.v1.feature)
- [Prepare what Transform starts from, from code alone](../live-circuit/circuit/agent/frontend/data/interface/prepare-conversion-candidate.v1.feature)
- [Place every step of the code under what each action does](../live-circuit/circuit/agent/frontend/data/interface/place-code-steps.v1.feature)
- [Arrange the windows of the workspace](../live-circuit/circuit/agent/frontend/data/resolution/features/arrange-workspace.v1.feature)
- [Build software from a new SEJ project](../live-circuit/circuit/agent/frontend/data/resolution/features/build-software.v1.feature)
- [Transform a repository into canonical features and monotonic scenario circuits](../live-circuit/circuit/agent/frontend/data/resolution/features/transform-repository.v1.feature)
- [Verify the transformed circuits against the original code and computational fixtures](../live-circuit/circuit/agent/frontend/data/resolution/features/verify-repository.v1.feature)
- [Prove a frontend and a backend capability end to end on every kernel](../live-circuit/circuit/agent/frontend/data/resolution/features/prove-capability-end-to-end.v1.feature)
- [Edit a circuit expression in its language](../live-circuit/circuit/agent/frontend/data/resolution/features/edit-circuit-in-language.v1.feature)
- [Publish the verified features and their circuits to cloud storage](../live-circuit/circuit/agent/frontend/data/resolution/features/publish-repository.v1.feature)
- [Execute a published circuit on project input or computational fixtures and watch the application respond](../live-circuit/circuit/agent/frontend/data/resolution/features/execute-scenario-circuit.v1.feature)
- [Debug a failing scenario and verify a fix](../live-circuit/circuit/agent/frontend/data/resolution/features/debug-scenario-circuit.v1.feature)
- [Open a project in the engineer’s own language](../live-circuit/circuit/agent/frontend/data/resolution/features/open-native-project.v1.feature)
- [Find a capability from the code that needs it](../live-circuit/circuit/agent/frontend/data/resolution/features/discover-capability.v1.feature)
- [Call a capability from the engineer’s own code](../live-circuit/circuit/agent/frontend/data/resolution/features/integrate-capability.v1.feature)
- [Build, run and debug the application that calls a capability](../live-circuit/circuit/agent/frontend/data/resolution/features/run-native-client.v1.feature)
- [Turn a rule in the engineer’s own code into a capability](../live-circuit/circuit/agent/frontend/data/resolution/features/contribute-native-rule.v1.feature)
- [Verify a rule against the engineer’s code and publish it](../live-circuit/circuit/agent/frontend/data/resolution/features/publish-native-rule.v1.feature)
- [Use a published capability in another project](../live-circuit/circuit/agent/frontend/data/resolution/features/reuse-capability.v1.feature)
- [Watch an agent do the work and direct it](../live-circuit/circuit/agent/frontend/data/resolution/features/direct-walkthrough.v1.feature)
- [Record a walkthrough and review it](../live-circuit/circuit/agent/frontend/data/resolution/features/record-walkthrough.v1.feature)
- [Fold the place's list beside the work](../live-circuit/circuit/shell/data/features/fold-place-list.v1.feature)
- [Work with SideFX's agent in a conversation](../live-circuit/circuit/agent/frontend/data/interface/converse-with-agent.v1.feature)
- [Open a saved project](../live-circuit/circuit/agent/frontend/data/interface/open-saved-project.v1.feature)
- [Find a project](../live-circuit/circuit/agent/frontend/data/interface/find-project.v1.feature)
- [Find my projects as I left them](../live-circuit/circuit/agent/frontend/data/interface/hold-project-list.v1.feature)
- [Keep and open my project's versions](../live-circuit/circuit/agent/frontend/data/interface/hold-project-versions.v1.feature)
- [Review a contract before I change it](../live-circuit/circuit/agent/frontend/data/interface/review-contract.v1.feature)
- [Find which circuits use each contract](../live-circuit/circuit/agent/frontend/data/interface/relate-project-files.v1.feature)
- [Release my project to the estate](../live-circuit/circuit/agent/frontend/data/interface/release-project.v1.feature)
- [Prove my feature's cases in the live app](../live-circuit/circuit/agent/frontend/data/interface/prove-cases-live.v1.feature)
- [Keep a run as a case of its feature](../live-circuit/circuit/agent/frontend/data/interface/keep-run-as-case.v1.feature)
- [Prepare a capability's declaration from its saved feature](../live-circuit/circuit/agent/frontend/data/interface/prepare-capability-declaration.feature)
- [Keep my projects in order](../live-circuit/circuit/agent/frontend/data/interface/arrange-projects.v1.feature)
- [Try a change as a draft](../live-circuit/circuit/agent/frontend/data/interface/try-draft.v1.feature)
- [Keep my place while I work in a project](../live-circuit/circuit/agent/frontend/data/interface/work-in-project.v1.feature)
- [Build every project I changed](../live-circuit/circuit/agent/frontend/data/interface/build-projects.v1.feature)
- [Write the typed call a project needs](../live-circuit/circuit/agent/frontend/data/interface/generate-capability-binding.v1.feature)
- [Find a capability by what I need](../live-circuit/circuit/agent/frontend/data/interface/find-capability.v1.feature)
- [Read a file by its own language](../live-circuit/circuit/agent/frontend/data/interface/resolve-language-service.v1.feature)
- [Make one step of a walkthrough on the page itself](../live-circuit/circuit/agent/frontend/data/interface/walk-page.v1.feature)
- [Admit one live run, for exactly what was approved](../live-circuit/circuit/agent/frontend/data/interface/admit-capability-run.v1.feature)
- [Record a walkthrough, with every classified value masked first](../live-circuit/circuit/agent/frontend/data/interface/hold-recording.v1.feature)
- [Open a project in the language it is written in](../live-circuit/circuit/agent/frontend/data/interface/open-project-in-language.v1.feature)
- [Build the client the engineer wrote](../live-circuit/circuit/agent/frontend/data/interface/build-native-project.v1.feature)
- [Say what was read of the engineer's method, and what is left of it](../live-circuit/circuit/agent/frontend/data/interface/read-native-rule.v1.feature)
- [Say whether the engineer's method and its circuit answer the same thing](../live-circuit/circuit/agent/frontend/data/interface/compare-native-results.v1.feature)
- [Say what a walkthrough's video is written as, and that nothing left the machine](../live-circuit/circuit/agent/frontend/data/interface/export-walkthrough-video.v1.feature)
- [Say what the walkthrough does next, and that it only ever does what was approved](../live-circuit/circuit/agent/frontend/data/interface/guide-walkthrough.v1.feature)

## Conversion and preview

- [Invoke a generated canonical capability page in the signed-in workspace](generated-capability-pages.feature)
- [Operate a browser project by revision in Project code](frontend-kernel/page-project.feature)
- [Inspect how a file became SEJ](../live-circuit/circuit/agent/frontend/data/interface/inspect-conversion.v1.feature)
- [Inspect a conversion from either the original code or the saved SEJ](frontend-kernel/inspect-conversion.feature), the earlier draft
- [Review a file by responsibility and improve its scenario boundaries](frontend-kernel/scenario-decomposition.feature)
- [Judge a conversion against the original module](frontend-kernel/verify-conversion.feature)
- [A measured conversion and its lesson obey the same SEJ contract](frontend-kernel/schema-conversion.feature)
- [Learn a measured page initialization repair](frontend-kernel/page-initialization.feature)
- [Repair an incomplete SEJ reading from retained rule evidence](frontend-kernel/repair-transitions.feature)
- [Convert the console's own files to SEJ](../live-circuit/circuit/agent/frontend/data/interface/convert-console-files.v1.feature)

## Capability authoring and execution

- [Compare the kernels’ evidence](../live-circuit/circuit/api-catalogue/data/features/compare-kernel-evidence.feature)
- [Compose a declaration whole](../live-circuit/circuit/api-catalogue/data/features/compose-declaration.feature)
- [Derive the circuit group](../live-circuit/circuit/api-catalogue/data/features/derive-circuit-group.feature)
- [Establish fulfillment](../live-circuit/circuit/api-catalogue/data/features/establish-fulfillment.feature)
- [Publish host capabilities](../live-circuit/circuit/api-catalogue/data/features/publish-host-capabilities.feature)
- [Read API estate scopes](../live-circuit/circuit/api-catalogue/data/features/read-api-estate-scopes.feature)
- [Run host catalog fixture](../live-circuit/circuit/api-catalogue/data/features/run-host-catalog-fixture.feature)
- [A file runs in its own language on each of its examples, sandboxed, and what each did is kept](../live-circuit/circuit/api-catalogue/data/features/run-in-sandbox.feature)
- [The host runs a file's function in the file's own language on each request, with no network](../live-circuit/circuit/api-catalogue/data/features/run-language-port.feature)
- [Pick what meets the objective, and stop when it's met](../live-circuit/circuit/api-catalogue/data/features/select-capability-for-objective.feature)
- [Show behavioral parity](../live-circuit/circuit/api-catalogue/data/features/show-behavioral-parity.feature)
- [A parameterised statement writes to a database and answers the rows it changed](../live-circuit/circuit/api-catalogue/data/features/sql-database-writer.feature)
- [Hold a service against its circuit group](../live-circuit/circuit/api-catalogue/data/features/verify-application-behavior.feature)
- [Verify capability evolution](../live-circuit/circuit/api-catalogue/data/features/verify-capability-evolution.feature)

## Content and publication

- [Publish API content](../live-circuit/circuit/api-catalogue/data/features/publish-api-content.feature)
- [Read API content asset](../live-circuit/circuit/api-catalogue/data/features/read-api-content-asset.feature)
- [Read API content body](../live-circuit/circuit/api-catalogue/data/features/read-api-content-body.feature)
- [Read API content library](../live-circuit/circuit/api-catalogue/data/features/read-api-content-library.feature)
- [Read API content publication history](../live-circuit/circuit/api-catalogue/data/features/read-api-content-publication-history.feature)
- [Read API content publication request](../live-circuit/circuit/api-catalogue/data/features/read-api-content-publication-request.feature)
- [Read API content publication](../live-circuit/circuit/api-catalogue/data/features/read-api-content-publication.feature)
- [Read API content publications](../live-circuit/circuit/api-catalogue/data/features/read-api-content-publications.feature)
- [Read API content revision](../live-circuit/circuit/api-catalogue/data/features/read-api-content-revision.feature)
- [Read API content sites](../live-circuit/circuit/api-catalogue/data/features/read-api-content-sites.feature)
- [Read API published content](../live-circuit/circuit/api-catalogue/data/features/read-api-published-content.feature)
- [A retained page's listed dependency bytes are returned to the caller who may read it](../live-circuit/circuit/api-catalogue/data/features/read-api-retained-content-asset.feature)
- [Read API retained content body](../live-circuit/circuit/api-catalogue/data/features/read-api-retained-content-body.feature)
- [Resolve API content digest](../live-circuit/circuit/api-catalogue/data/features/resolve-api-content-digest.feature)
- [Resolve API published content path](../live-circuit/circuit/api-catalogue/data/features/resolve-api-published-content-path.feature)
- [Update API content publication](../live-circuit/circuit/api-catalogue/data/features/update-api-content-publication.feature)
- [Withdraw API content publication](../live-circuit/circuit/api-catalogue/data/features/withdraw-api-content-publication.feature)

## Credential references

- [A person seals a secret in the vault under its reference](../live-circuit/circuit/api-catalogue/data/features/store-engineering-credential.feature)
- [Every reference the vault holds, never a value](../live-circuit/circuit/api-catalogue/data/features/list-credential-references.feature)
- [Whether a secret is stored, its version and when, never its value](../live-circuit/circuit/api-catalogue/data/features/read-credential-non-disclosure.feature)
- [Who used a secret, and when](../live-circuit/circuit/api-catalogue/data/features/read-credential-uses.feature)
- [A secret is granted, by reference, to what may use it](../live-circuit/circuit/api-catalogue/data/features/grant-credential.feature)
- [A secret gets a new value under the same reference](../live-circuit/circuit/api-catalogue/data/features/rotate-credential.feature)
- [A secret is revoked, and what relied on it is named](../live-circuit/circuit/api-catalogue/data/features/revoke-credential.feature)

## Ontology review

- [Keep ontology change set](../live-circuit/circuit/api-catalogue/data/features/keep-ontology-change-set.feature)
- [Keep ontology review](../live-circuit/circuit/api-catalogue/data/features/keep-ontology-review.feature)
- [List ontology change sets](../live-circuit/circuit/api-catalogue/data/features/list-ontology-change-sets.feature)
- [List ontology declarations](../live-circuit/circuit/api-catalogue/data/features/list-ontology-declarations.feature)
- [List ontology reviews](../live-circuit/circuit/api-catalogue/data/features/list-ontology-reviews.feature)
- [Read ontology change set](../live-circuit/circuit/api-catalogue/data/features/read-ontology-change-set.feature)
- [Read ontology declaration set](../live-circuit/circuit/api-catalogue/data/features/read-ontology-declaration-set.feature)
- [Read ontology declaration](../live-circuit/circuit/api-catalogue/data/features/read-ontology-declaration.feature)
- [Read ontology topology](../live-circuit/circuit/api-catalogue/data/features/read-ontology-topology.feature)
- [Submit ontology change set](../live-circuit/circuit/api-catalogue/data/features/submit-ontology-change-set.feature)

## Lifecycle and its cases

- [A request is carried through a capability's lifecycle to its audience, or held at the first obligation it can't meet](../live-circuit/circuit/api-catalogue/data/lifecycle/features/capability-lifecycle.feature)
- [Whether a run executed a capability](../live-circuit/circuit/api-catalogue/data/lifecycle/features/run-executed.feature)
- [Verify the declared scenario corpus against the standard harness law](../live-circuit/circuit/api-catalogue/data/lifecycle/features/verify-capability-scenario-outcomes.feature)
- [A company is judged capital light or capital heavy from its latest statements](../live-circuit/circuit/api-catalogue/data/lifecycle/features/assess-capital-intensity.feature)
- [Whether a store can promise an order for pickup, from its unreserved stock](../live-circuit/circuit/api-catalogue/data/lifecycle/features/assess-pickup-availability.feature)
- [Generate executive financial report v5](../live-circuit/circuit/api-catalogue/data/lifecycle/features/generate-executive-financial-report-v5.feature)
- [Order line pricing](../live-circuit/circuit/api-catalogue/data/lifecycle/features/price-order-line.feature)
- [Read Yahoo financial statements](../live-circuit/circuit/api-catalogue/data/lifecycle/features/read-yahoo-financial-statements.feature)

## Engineering tools and retained test inputs

- [Preserve objective provenance and advance required entry work deterministically](../tools/estate-engineering/entry-recovery/inputs/contract.feature)
- Modular controller · [Request capability from objective v3](../tools/estate-engineering/modular/inputs/controller.feature)
- [Contracted capability outcomes determine success](../tools/estate-engineering/outcome-contract/inputs/contract.feature)
- Single selection input · [Request capability from objective v3](../tools/estate-engineering/single-selection/inputs/base-feature.feature)
- Single selection workflow · [Request capability from objective v3](../tools/estate-engineering/single-selection/inputs/workflow.feature)
- [Preserve objective meaning while narrowing inference](../tools/estate-engineering/structured-objective/inputs/contract.feature)
- [Generic invariant tool selection with forward progress](../tools/estate-engineering/two-turn-route/inputs/contract.feature)
- [List the active API capabilities](../tools/live-circuit/catalogue-index.feature)
- [Check an email address](../tools/live-circuit/test-data/project-pages/check-address/check-address.feature)
- [Look up a stock price](../tools/live-circuit/test-data/project-pages/stock-price/stock-price.feature)
