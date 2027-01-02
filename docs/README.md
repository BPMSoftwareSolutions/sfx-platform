# SideFX platform documentation

Every engineer, agent and harness starts here. Browse the [Gherkin features](features.md),
[implementation guides](implementation-skills/README.md), [evidence by subject](evidence/README.md)
or [Transform Agent repair and evidence](transform-agent/README.md).

**Every tool is a [deterministic SEJ project in Project code](sla/product-contract.md#every-tool-is-an-sej-project-in-project-code).**
A script may only check. No step, hand-off, fixture value, saved project or declaration may depend on one.

**[Calling a capability needs no endpoint](sla/product-contract.md#calling-a-capability-needs-no-endpoint).** Call it by
name. The CLI's sign-in asks for no URL and the desktop's does, and neither is the repair for a capability that fails.

For repairs, start with [canonical Gherkin in Project code](sla/product-contract.md#canonical-gherkin-starts-every-repair).
For interrupted transformations, see [deterministic checkpoints](sla/product-contract.md#deterministic-transform-checkpoints)
and [how to prove a repair and resume](sla/authoring-sla.md#repair-and-resumption-evidence).

The [documentation discoverability invariant](sla/product-contract.md#documentation-discoverability)
requires a path from this index to each document. Add a relative Markdown link here
or in a guide reachable from here. Link each page individually. Supporting files
can be grouped under a linked folder. Stage the change and run
[`node docs/check-discovery.mjs`](check-discovery.mjs) from the repository root.
It checks the shared entry points, follows links to tracked pages and checks evidence
manifests. Review evidence scope and authorized reads separately.

## What governs

Above all of them stands the governing principle, [Scenario-Driven Architecture](scenario-driven-architecture.md):
the experience is the first upstream contract. Every governing document below is read under it, and
where one differs it is brought under the principle.

Only the documents in [`sla/`](sla/README.md) govern the product:

| Document | Governs |
| --- | --- |
| [OV3 objective and route taxonomy](sla/objective-routing-taxonomy.md) | Governing foundation for every feature, request, UX, capability, procedure and workflow: invariant inheritance, permitted variability, routing and evidence. |
| [Product boundary and lifecycle contract](sla/product-contract.md) | The five architecture components and their vocabulary, component boundaries, invariants, ownership and the estate request and feature lifecycle. |
| [Capability catalogue design contract](sla/capability-catalogue.md) and its [bound contract](sla/capability-catalogue.v1.json) | The API capability catalogue's intended design and SLOs, bound end to end: backend objects and operations, the pages that list, open and publish commands and the verification they show, and each objective's measure over an observation ledger. |
| [Capability authoring SLA](sla/authoring-sla.md), [evidence register](sla/authoring-evidence.v1.json) and [objective declarations](sla/authoring-objectives.v1.json) | Evidence-linked authoring invariants, forward-only boundary handoffs, regression-based blockers and service objectives. |
| [Deterministic authoring workloads](sla/authoring-workloads.md) and [workload catalogue](sla/authoring-workloads.v1.json) | Maintained estate-engineering stages, bounded contributions, durable resume, native composition closure and proposed workload budgets. |
| [Authoring SLIs](sla/authoring-slis.md) and [measured baseline register](sla/authoring-sli-baselines/README.md) | Historical timing, rework and coverage evidence for continuous improvement; observations retain their exact measurement scope. |
| [Platform service level agreement](sla/product-sla.md) and [SLO catalogue](sla/slo-catalogue.json) | What the hosted browser, desktop, installed CLI and installer publication promise, and how that is measured. |
| [Change admission contract](sla/change-admission.md) | How a candidate change is dispositioned before it is admitted. |
| [Content delivery boundary](sla/content-delivery-boundary.v1.json) and [primitive inventory](sla/primitive-inventory.v1.json) | Content delivery ownership and the supported interaction primitives. |

Every other document in this repository is a current guide, a proposal, a dated record or a
historical record. None of them can change a boundary, an objective or an ownership rule. Where
one disagrees with `sla/`, `sla/` is right; correct the other document or mark it, and do not
follow it. [Establishing the SLA](Establishing%20the%20SLA.md) is the rationale for the governing
documents and is subordinate to them.

## Current guides

For the shared SEJ engine, API catalogue maintenance and frontend kernel, start with
[integration status and remaining work](integration-status.md). It records the current
gaps, evidence and acceptance checks, including the [unreadable circuit report](frontend-kernel/circuit-readability.md).

Start with [Contract-driven development in SideFX](implementation-skills/contract-driven/README.md)
for the shared development, delivery and live verification workflow.

Choose the estate capability workflow by what the caller needs.

- [Create a capability from scratch](maintenance/create-estate-capability.md) starts in Project code with
  **New software** and follows a complete Gherkin example through local checks. It explains the first release.
- [MongoDB Document Store on staging](maintenance/mongodb-document-store-2026-12-30.md) follows a real
  first release through `author-provider`, estate publication, activation and three live Maintenance checks.
- [Keep Project List on staging](maintenance/keep-project-list-2026-12-30.md) is a first release of one
  decision with no provider, from its feature to the page that uses it.
- [Project versions on staging](maintenance/project-versions-2026-12-30.md) releases three capabilities over MongoDB with
  their four providers, from their features to the page that keeps and opens versions.
- [Contract uses on staging](maintenance/contract-uses-2026-12-30.md) revises one of them and a provider in use, and adds the
  capability that finds what uses a contract.
- [Release my project](maintenance/release-project-2026-12-30.md) puts a whole release behind two presses in Project code,
  and shows how it was proved on the receipts of earlier releases.
- [Prove my feature's cases live](maintenance/prove-cases-live-2026-12-31.md) runs and records a feature's cases in the app, and shows
  how the tool recorded its own.
- [Build, register and check what changed](maintenance/build-register-check-2026-12-31.md) says how each was made and proved. Three steps of making a feature were done by hand: building its project, writing what the repository keeps of it, and choosing which checks to run. Each is now one press.
- [Maintain a capability](maintenance/estate-capability-lifecycle.md) follows a failing visit through
  import, debugging, separate publication and activation, recovery and caller verification.
- [Store Credential on staging](maintenance/store-credential-2026-12-30.md) links the saved projects
  and retained runs behind the repair decisions.
- [Migrate a SQL Server database to PostgreSQL](maintenance/postgres-migration-2027-01-01.md) records
  what is declared for the migration, what a live run proves today, and how the capability is verified.
- [Walk A Page, decided by its feature and walked in the estate](maintenance/walk-a-page-in-the-estate-2027-01-02.md)
  says how a walk is made now, in the page, the desktop and the estate, and what is proved.
- [Walk A Page, and shared tools in SEJ](maintenance/walk-a-page-2027-01-01.md) is its history: the thirteen
  throwaway drivers it replaces, and each step up to 1 January 2027.
- [Migrate an estate capability to MongoDB](maintenance/mongodb-migration-2027-01-01.md) records the
  reusable migrator, the digests a live run reconciles against the pilot, and what stops the keep.
- [Run a capability from its MongoDB revision](maintenance/mongodb-invocation-2027-01-02.md) says what runs it, what
  is proved on a local MongoDB, and what staging still needs.
- [The language service, declared in the estate](maintenance/resolve-language-service-2027-01-02.md)
  records the two governed changes behind it, why an outcome's meaning is not its position in a
  contract's enum, and the refusal its first run answers.

These describe the surfaces the platform SLA covers. They must agree with `sla/`; a disagreement
is a defect in the guide.

For documentation-only maintenance, the owner's delivery preference is to validate locally,
commit and push directly to `main`. Do not open a pull request or manually dispatch GitHub Actions
solely to deliver documentation. This describes Git delivery; it does not turn documentation into
product acceptance or change the governing boundary and lifecycle contracts.

| Surface | Guides |
| --- | --- |
| Hosted browser | [Frontend image and API cutover](frontend-release.md) |
| Frontend kernel | [Reading provider](frontend-kernel/parser/README.md) and [conversion scenarios](features.md#conversion-and-preview) |
| Desktop | [Desktop commands and packaging](../desktop/README.md), [sign-in](desktop-sign-in.md), [project management](desktop-project-management.md), [macOS packages](desktop-macos.md), [Windows signing](desktop-windows-signing.md) |
| Installer publication | [Desktop web downloads](desktop-web-downloads.md) |
| Installed CLI | [API clients](../clients/api/README.md), [CLI sign-in](cli-login-client.md) |
| SideFX Foundry | [Implementation guide](implementation-skills/foundry/README.md), [inspection record](foundry/README.md) and [catalogue needs](request-foundry-backends-2026-12-16.md) |
| Formal verification | [Illustrated user manual and engineering handbook (PDF)](../output/pdf/sidefx-formal-verification.pdf), [narrated walkthrough (MP4)](../output/video/sidefx-formal-verification.mp4), [captions (SRT)](../output/video/sidefx-formal-verification.srt), [implementation guide](implementation-skills/verification/README.md), [adoption record](verification/README.md) and [needs](request-verification-backends-2026-12-19.md) |
| Project code | [Governing principle](scenario-driven-architecture.md), [what Project code shows and how the agent transforms a repository](frontend-kernel/project-scenarios.md), [work in your own language](frontend-kernel/own-language.md), [adoption record](frontend-kernel/README.md#repository-transformation-adopted-december-22) and [needs](request-scenario-resolution-backends-2026-12-21.md) |
| Transform Agent | [mp3-editor investigation](transform-agent/README.md), [engineering gaps](transform-agent/mp3-editor/engineering-gaps.md) and [coding agent reads](coding-agent/reads/README.md) |
| Explorer | [Implementation skills](implementation-skills/README.md), [semantic agent IDE direction](semantic-agent-ide-direction.md), [live circuit](../live-circuit/circuit/README.md), [observation altitudes](observation-altitudes.md), [naming vocabulary](canonical-scenario-blueprint.md) |
| Tools | [Live circuit tools](../tools/live-circuit/README.md), [retained requests](../tools/requests/README.md), [Git reconciliation](../tools/reconcile/README.md), [scene and screen coverage](coverage/README.md), [fulfillment](fulfillment/README.md), [a resolved binding decides the equity price, 2026-12-24](../tools/estate-changes/equity-price-selection/README.md), [several estate capabilities become one project, 2026-12-26](../tools/estate-changes/convert-estate-capabilities/README.md), [real canonical Gherkin for the run's blocked capabilities, 2026-12-27](../tools/estate-changes/canonical-gherkin-2026-12-27/README.md), [a capability runs from MongoDB, 2027-01-02](../tools/estate-changes/invoke-from-mongodb/README.md) |
| API catalogue | [Incremental publication protocol and local verification](run-circuit-performance/incremental-publication.md), [design request for publishing in any number](request-catalogue-publishing-design-2026-12-17.md), [what Readiness waits on](request-readiness-backends-2026-12-19.md) |

## Proposals and designs

Not current behavior until an owner implements and verifies them:
[Gherkin editor research and proposed SEJ authoring features](coding-agent/gherkin-authoring.md),
[circuit-driven UI strategy](sidefx-circuit-driven-ui-strategy.md),
[requested workspace reads](declared-workspace-reads.md),
[observation altitudes ideation](observation-altitudes-intent.md),
[circuit layout plan](circuit-layout-flow-alignment-plan-2026-09-23.md),
[circuit event baseline](circuit-event-material-baseline-2026-09-23.md),
[replay timing fidelity](replay-timing-fidelity.md),
[reading JavaScript and writing SEJ through the catalogue](frontend-kernel/read-by-rule.md),
[inspecting JavaScript and SEJ side by side](frontend-kernel/visible-conversion-verification.md) with [interaction scenarios](frontend-kernel/inspect-conversion.feature),
[decomposing a file into scenario circuits by responsibility](frontend-kernel/scenario-decomposition.md) with [review scenarios](frontend-kernel/scenario-decomposition.feature),
[opening Project code on a project's scenarios and proving each outcome variant](frontend-kernel/project-scenarios.md),
[Transform's commands and the page's outcome reader, a work plan, 2026-12-23](frontend-kernel/transform-commands-2026-12-23.md),
[proposed Transform repair capabilities in Project code](transform-agent/mp3-editor/project-code-capabilities.md) and [acceptance cases](transform-agent/mp3-editor/acceptance.md),
[Python source to capability specification](python-source-capability-authoring.md),
[GCP integration plan](gcp-integration/implementation-plan.md), its [realization](gcp-integration/realization.md) and its [provider verticals](gcp-integration/provider-verticals.md),
[run-circuit performance strategy](run-circuit-performance/README.md#implementation-strategy),
[home page design](home-page-design.md),
[portable SEJ projects and contract management in MongoDB](mongodb/SideFX-MongoDB-Pilot.md) with its [intent](mongodb/intent.md) and
[the MongoDB library declared on staging, 2026-12-27](../tools/estate-changes/mongodb-library/README.md),
[the estate's scenario graphs read](capability-experience/estate-scenario-graphs/README.md), a declaration prepared for the API capability catalogue and not yet published (2026-12-12).

## Dated records

Investigations, incidents, releases and requests. Each describes what was true on its date.

- [Transform Agent on mp3-editor, 2026-12-25](transform-agent/mp3-editor/evidence.md).
  [Compare the saved and fresh runs](transform-agent/mp3-editor/run-comparison.csv)
  and inspect [6,894 operations](transform-agent/mp3-editor/all-steps.csv) and
  [2,599 rejected sites](transform-agent/mp3-editor/rejected-sites.csv).
- [The eight Transform repair tools, live results and evidence, 2026-12-26](transform-agent/mp3-editor/repair-tools/README.md).
- [Where Transform stops on mp3-editor, from its recorded runs, 2026-12-26](transform-agent/mp3-editor/where-transform-stops/README.md).
- [Tool selection and working network evidence, 2026-11-09](sla/agent-loop-verifications/2026-11-09-tool-selection-outcome/README.md).
- [Hugging Face Circuit Workbench, 2026-09-10](../deploy/huggingface/README.md) and its [deployment record](huggingface-verification.json).
- Generated component acceptance records for [charts](../tools/live-circuit/generated/chart/chart.acceptance.md),
  [code](../tools/live-circuit/generated/code/code.acceptance.md), [forms](../tools/live-circuit/generated/form/form.acceptance.md),
  [media galleries](../tools/live-circuit/generated/media.gallery/media.gallery.acceptance.md),
  [tabs](../tools/live-circuit/generated/tabs/tabs.acceptance.md) and [timelines](../tools/live-circuit/generated/timeline/timeline.acceptance.md).
- [What Transform can build on, building an agent with Build, and how usable SEJ is, 2026-12-23](analysis/agent-capability-research-2026-12-23.md).
  A read-only research round run by agents, at platform commit `f2cff7c7`.
  - Transform can reuse a live agent turn, but its own commands aren't published. A first real turn is 9 to 11
    generations away.
  - Building an agent with Build rates 1 of 5 today. No press reaches a live capability, and a build with no
    fixtures counts as BUILT.
  - SEJ rates 2 of 5, and SEJ with code 1.5 of 5. Conversion goes one way, and a converted circuit is ten times its
    code's bytes.
  - `read-code-into-circuit` sends a whole file to a model without redaction.
  - It also measures how the research agents performed and names the deterministic tools that would do their
    repeated work.
- [Validating the Build round, 2026-12-23](coding-agent/build-round-validation-2026-12-23.md). A read-only check of
  one session's report on platform commits `51dae2e1` and `d4cdcff7` against the repositories, sfx-website, the SDA
  language kernels and sfx-api.
  - Build holds at the level of its rules, not on the page. Its `build-project` document fails the design's schema.
  - No written command is reachable from a live press yet, and two are not ready to publish.
  - The `kept()` defect is in the platform's `expression.js` too.
  - Java already runs on the staging image.
  - It also reframes the five decisions the report asked for, and says what generalizes.
  - It measures what each test suite costs and why. The workbench suite takes 261 s, and none of that cost buys
    evidence.
  - An amendment records what the owner's `260a9c18` settled: Java, project documents in identity and the platform's
    `kept()` fix.
- [What deterministic tools make conversion to SEJ simple and cheap, 2026-12-28](frontend-kernel/conversion-tooling-2026-12-28.md).
  Across the product's own hole record for 8 partial files (4,394 places), 88.3% of what is left as code is calls and
  names from other files and 0.8% is an unmatched node kind, so new syntax rules cannot move it and conversion order
  is the largest lever: every one of the 19 leaf files converted whole. Measured across all 22 installed conversions,
  the model wrote 119 of 13,797 credited forms — 0.9%, every one of them an outcome name or an input type, and not one
  an operator, step, provider or `when`. So two tools close the whole of the model's share. A pre-registered prediction
  from import and export forms was refuted at n=32 and is recorded as such.
  Separately, finishing a conversion is impossible: a file's stage is read from a committed
  `scenes.json.gz` that holds 20 entries, none under `agent/`, and has no producer in the repository, so today's
  conversions moved the chain by zero. It classifies the 93 Project code projects and the declared capabilities as
  deterministic or inference-backed under the owner's rule, finds that six of the eleven tools first proposed already
  exist (`Resolve Project Module Exports`, `Check Against Original`, `generate-fixtures` among them), shows why
  Transform cannot be the route since it requires the canonical feature it ought to write, ranks the three model calls
  by cost, and finds the single variable separating a whole conversion from a partial one. A later attempt to carry one
  file to a committed document found the gating tool: `prepare.mjs` needs both zero holes and a recorded call, exactly
  one of the 272 remaining files reads whole (`circuit/execution-cursor.js`, at revisions 39, 40 and 41 alike), and its
  only caller passes a scene deck of 3,644 nodes at depth 9 against the recorder's cap of 256 nodes and depth 7, so
  every row is dropped. The producer for keeping such an input by reference was the missing half and is now built and
  tested (`record.mjs`'s `retained` option against `retained.mjs`'s `$retainedInput`), which uncovered a second wall
  beneath the first: that file's other argument is a run of 17,092 nodes holding three `Map`s, which is not JSON and
  cannot be referenced either, since it is derived state rather than committed evidence. The same attempt found
  that the product's "converted whole" and the repository's hole count are not the same measurement, and that revision
  skew does not explain the difference. A later section settles that: the difference is the read mode. With one reader,
  one file and one set of links, a single read answers WHOLE where the graph's `every: true` batch reports 2, 3, 26 and
  15 holes, and `agent/relations.js` differs with no links at all. Everything built on `graph.read` inherited the
  batch's holes, the inventory's counts among them, so the local residue was largely an artifact and the product was
  right. What actually blocks installation is fixture capture: the writer converts these files, but their inputs are
  page data, runs, decks and source text, which the recorder cannot keep.
- [Contract traceability: Project code's five scenes, 2026-12-22](frontend-kernel/contract-traceability-2026-12-22.md).
  A read-only audit at commit `abe67219`. It traces each of the 73 scenarios from its canonical feature, through each
  consumer contract and the 29 flow contracts, to the code, the proof and the live status. It also traces the 22
  handoffs between the scenes. No scenario was fulfilled: 22 partial, 25 drawn only from the design's kept evidence,
  and 26 not fulfilled. Nothing produces any scene's outcome on a project. It lists 21 shapes with no contract, nine
  actors with no consumer contract, and the two gaps the design leaves open. Its evidence pages are in
  [`contract-traceability-2026-12-22/`](frontend-kernel/contract-traceability-2026-12-22/). The
  [fulfillment gate](fulfillment/README.md) now computes these levels from evidence.
- [Does every obligation of Project code's experience contract have a downstream contract? 2026-12-22](frontend-kernel/experience-contract-audit-2026-12-22.md). A read-only audit of the 24 contracts the 19 consumers hand each other and every clause of each consumer contract, at commit `2586ead0`: 3 contracts held by a schema, 18 partly and 3 not at all; two tests that assert what a consumer contract forbids; no catalogue capability published in a form that meets its contract; and the 26 decisions that must come first, each with its owner.
- [Request: run a repository through the frontend kernel, live, without a build step, 2026-12-20](frontend-kernel/repository-to-sej-2026-12-20.md). What `tiny-svg-editor` showed about reading TypeScript and operating a page project, what stopped the work, and the three decisions it waits on.
- [Console conversion failures and how to prove a reusable repair, 2026-12-15](frontend-kernel/conversion-learning-2026-12-15.md). Reader comparison, evidence from the Node implementation and a proposed qualification process.
- One shell: [both apps drawn from one navigation, recorded at 322 of 322 cells, 2026-12-06, amended 2026-12-07 and 2026-12-08](app-parity/README.md), built to the sfx-website parity design at `566d6a7f`, with each app's [observed recording](app-parity/observed/), what was kept beyond the design, and the differences that remain.
- Maintenance and the API catalogue: [the integration, its evidence and its verification, 2026-12-07](maintenance/README.md). It records both places built from sfx-website's circuit maintenance and API catalogue maintenance designs, at the revision its adoption commit names, in both apps, with each scene of both designs replayed against the page's step. Its [request to sfx-api](request-maintenance-backends-2026-12-07.md) names what both pages draw as absent until it is published. The API catalogue's Engineering row and six areas, at the design's revision of 2026-12-08, are recorded there too. Their [request to sfx-api](request-api-catalogue-engineering-2026-12-08.md) names every engineering command, with its route or request and its answer.
- The coding agent: [the integration, its evidence and its verification, 2026-12-08](coding-agent/README.md). It records the place built from sfx-website's coding agent design in both apps: one conversation, the person's conversations as the shell's list, every read and run a command of the API capability catalogue. Its [request to sfx-api](request-coding-agent-backends-2026-12-08.md) names the nine commands the page draws as not available yet until they are published.
- Run analysis: [the record of its adoption, from 2026-12-10](run-analysis/README.md), kept as each step lands. Run analysis is built from sfx-website's run analysis design, in both apps: every kept run read the way an engineer reads a database, its SQL the API catalogue's one workspace, its run views Maintenance's drawing and the console's evidence model, its reveals, findings, fixture runs, dock and splitters the shared SEJ engine's. Its [request](request-run-analysis-backends-2026-12-10.md) says where each of its needs lands: the catalogue commands and identity database stores are made from the API catalogue page, and the kernel's records are asked of sfx-api.
- The frontend kernel: [the record of its adoption, from 2026-12-12](frontend-kernel/README.md), kept as each step lands. It is built from sfx-website's frontend kernel design, in both apps. `node-page` runs the console's converted files as SEJ in the page; it is part of the SFX platform, not the SDA kernel. Each file is held to its original by parity in a real browser, then replaced through stand-ins. Its [request](request-frontend-kernel-backends-2026-12-12.md) says where each need lands. Only `read-by-rule` is another owner's, made from the API catalogue page; the rest is this repository's, held by its vectors.
- Run-circuit performance: [why the run's circuit draws late, measured on staging, 2026-12-09](run-circuit-performance/README.md), with its [evidence](run-circuit-performance/evidence-2026-12-09/). In run `1ff23d6a` the turn was answered at 98 s with three of eight circuits filled, and the last filled at 146 s. It answers what pub/sub covers and whether to cache in GCP, ranks the missed opportunities, and proposes a phased fix. No step changes the API host: each is made in this repository, declared in the API capability catalogue from the API catalogue page, or admitted through the API's managed capabilities, and the record says what the catalogue can and cannot change.
- Run surfaces: [the run strip, the Runs level and the estate home, 2026-12-03](run-surfaces-design-2026-12-03/README.md), designed under the console's contracts, approved, built, and verified with two live runs of the reference objective on staging.
- Estate playback export: [the export, its 20-rule tie-out and its findings, 2026-12-03, amended 2026-12-04](estate-playback-export/README.md). It holds the estate playback, capability documents, scenario blueprints and run evidence against each other, and was verified live on staging. On 2026-12-04 the circuit contract was changed to time each route mark on the run clock and to bind the replay dot by those marks. That resolved the replay dot running ahead of the evidence and the nested chip links that departed from the contract. Eight returned outcomes are still undeclared; that finding is the estate owner's.
- Fulfillment invariant: [what every fulfilled 2026-11-07 request shared, and the composition roadmap, 2026-11-09](analysis/fulfillment-invariant-2026-11-09.md), with the [capability composition package](../tools/capability-composition/README.md) qualified in an estate copy, its procedures installed live, and the remaining steps in its [runbook](../tools/capability-composition/RUNBOOK.md).
- Financial capability authoring: [13-capability analysis, 2026-11-08](analysis/financial-capability-authoring-2026-11-08/README.md), [per-capability evidence](analysis/financial-capability-authoring-2026-11-08/capabilities.md) and [SQL inspection map](analysis/financial-capability-authoring-2026-11-08/sql-map.md). Records the proven declaration workflow, canonical feature/scenario drift, qualified build-stage timing and delivery evidence.
- OV3 engineering research: [authoring history and reuse findings, 2026-11-07](analysis/ov3-authoring-history-2026-11-07.md), with a [repeatable capability creation procedure](analysis/ov3-authoring-history-2026-11-07.md#repeatable-capability-creation-procedure), [contract readbacks](analysis/ov3-authoring-history-2026-11-07/creation-contracts.json) and [retained evidence projections](analysis/ov3-authoring-history-2026-11-07/evidence.json). Includes the managed-conversation checkpoint, passing precedents, original financial-report continuation point and coverage limits.
- Investigations: [browser sign-in](analysis/browser-sign-in-2026-10-26.md), [declared observer](analysis/declared-observer-2026-11-01.md), [standalone API comparison](analysis/standalone-api-comparison-2026-10-31.md), [provider integration](provider-integration-2026-10-11.md), [replay timing log](replay-timing-fidelity/timing-log.md), [circuit mapping trace](circuit-mapping-trace-2026-09-23/README.md).
- Failures: [browser acceptance 40367073439](browser-acceptance-failure-40367073439.md), [browser acceptance 2026-10-27](ci-browser-acceptance-2026-10-27.md), [evidence completion](ci-evidence-completion-2026-10-29.md), [retention delivery](ci-retention-delivery-2026-10-29.md), [session delivery](ci-session-delivery-2026-10-29.md), [durable acceptance](durable-acceptance-failure-40400381823.md), [Estate delivery](estate-delivery-failure-40418478341.md), [observer concurrency](staging-observer-concurrency.md).
- Releases and acceptance: [desktop milestone](desktop-ide-milestone.md), [desktop 0.2.2](desktop-release-0.2.2.md), [desktop 0.2.3](desktop-release-0.2.3.md), [home and enrollment](website-home-enrollment.md), [staging verification audit](staging-verification-audit.md), which the SLA cites for gate qualification.
- GCP integration inputs: the [reporting journey, 2026-11-11](gcp-integration/gcp-integration-reporting-journey.md), the [MVP strategy, 2026-11-11](gcp-integration/gcp-integration-mvp.md), the [preferred experience, 2026-11-11](gcp-integration/gcp-integration-preferred-experience.md), the [shift to use cases, 2026-11-11](gcp-integration/gcp-integration-shift.md), the [live catalogue baseline, 2026-11-11](gcp-integration/catalogue-baseline-2026-11-11.json), the [superseded first plan, 2026-11-11](gcp-integration/first-plan-2026-11-11.md), the [design discussion, 2026-11-11](gcp-integration-discussion.md) and the [source documents it cites](gcp-integration/README.md#source-material), which were copied from outside this repository. They are inputs to the plan, not SideFX specifications.
- Requests to other owners: [graph retention](request-per-root-run-graph-retention.md), [retained run list, 2026-12-03](request-retained-run-list-2026-12-03.md), [ontology maintenance backends, 2026-12-06](request-ontology-maintenance-backends-2026-12-06.md), [Maintenance and API catalogue backends, 2026-12-07](request-maintenance-backends-2026-12-07.md), [coding agent backends, 2026-12-08](request-coding-agent-backends-2026-12-08.md), [API catalogue engineering, 2026-12-08](request-api-catalogue-engineering-2026-12-08.md), [run analysis backends, 2026-12-10](request-run-analysis-backends-2026-12-10.md), [frontend kernel, 2026-12-12](request-frontend-kernel-backends-2026-12-12.md), [catalogue publishing design for sfx-website, 2026-12-17](request-catalogue-publishing-design-2026-12-17.md), [capability vocabulary design for sfx-website, 2026-12-18](request-capability-vocabulary-design-2026-12-18.md), [readiness backends, 2026-12-19](request-readiness-backends-2026-12-19.md), [formal verification needs, 2026-12-19](request-verification-backends-2026-12-19.md), [deterministic scenario resolution needs, 2026-12-21](request-scenario-resolution-backends-2026-12-21.md).
- Formal verification: [the record of its adoption, from 2026-12-19](verification/README.md), kept as each step lands. Verify and Ledger are two views of Explorer, built from sfx-website's formal verification design in both apps. Every obligation a capability carries stands at what the method that discharged it may claim.
- Article research about other organizations, outside the SideFX specification.
  [Dubai Chambers and Cognizant](research-for-articles/dubai-chambers-and-cognizant.md),
  [agentic engineering](research-for-articles/agentic-engineering-dubai-chambers-and-cognizant.md),
  [NESO and Palantir](research-for-articles/capability-deal-signal-neso-palantir-contract.md),
  [TCS HyperVault](research-for-articles/capability-deal-signal-tcs-hypervault.md),
  [coding agent labor](research-for-articles/capability-governance-openai-coding-agent-labor.md)
  and [OneByZero](research-for-articles/capability-governance-watch-one-by-zero.md).

## Historical records

These describe retired surfaces. Do not treat them as current behavior.

- [Original frontend writer proposals](frontend-kernel/writing/history/README.md).
- The eleven ontology maintenance screens (`/circuit/ontology/<screen>`), retired 2026-12-07; Maintenance's Ontology review (`/circuit/ontology`) replaces them: [the ontology maintenance skill](implementation-skills/ontology-maintenance/README.md), [its integration, 2026-12-06](ontology-maintenance/README.md) and its [status note](ontology-maintenance/integration-status.md), built from the [owner's review of the estate ontology, 2026-12-05](analysis/Review%20of%20the%20estate%20ontology.md). Its kept evidence (`ontology-maintenance/evidence/`) still backs the review's tests.
- Estate workspace and flight screens, retired 2026-12-03; Explorer's estate look replaces them: [Estate monitoring](desktop-estate-monitoring.md), [Estate execution topology](desktop-estate-execution.md), [hosted execution capture](estate-live-capture.md), [Estate execution topology handoff](estate-execution-topology-handoff/README.md) and its [projection contract](estate-execution-topology-handoff/projection-contract.md), [flight experience handoff](flight-experience-handoff/README.md), [flight integration](flight-service-integration.md).
- Retired website, removed 2026-10-07: [website design](website-design-spec.md), [architecture](architecture.md), [visual integration audit](visual-integration-audit.md), [media operations](media-operations.md), [Azure website deployment](azure-deployment.md).
- Composite staging host, retired 2026-11-01: [automatic staging deployment](automatic-staging-deployment.md), [staging runbook](live-circuit-staging-deployment.md), [kernel targets](kernel-target-deployment.md), [live verification](live-circuit-verification.md), [browser session contract](live-circuit-browser-session.md), [staging OpenTelemetry](staging-opentelemetry.md), [Grafana](grafana-oss.md), [provider details](live-circuit-provider-details.md).
