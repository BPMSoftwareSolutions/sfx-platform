# SideFX platform documentation

## What governs

Only the documents in [`sla/`](sla/README.md) govern the product:

| Document | Governs |
| --- | --- |
| [Product boundary and lifecycle contract](sla/product-contract.md) | The four architecture components and their vocabulary, component boundaries, invariants, ownership and the estate request and feature lifecycle. |
| [Capability authoring SLA](sla/authoring-sla.md), [evidence register](sla/authoring-evidence.v1.json) and [objective declarations](sla/authoring-objectives.v1.json) | Evidence-linked authoring invariants, forward-only boundary handoffs, regression-based blockers and service objectives. |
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

These describe the surfaces the platform SLA covers. They must agree with `sla/`; a disagreement
is a defect in the guide.

For documentation-only maintenance, the owner's delivery preference is to validate locally,
commit and push directly to `main`. Do not open a pull request or manually dispatch GitHub Actions
solely to deliver documentation. This describes Git delivery; it does not turn documentation into
product acceptance or change the governing boundary and lifecycle contracts.

| Surface | Guides |
| --- | --- |
| Hosted browser | [Frontend image and API cutover](frontend-release.md) |
| Desktop | [Desktop commands and packaging](../desktop/README.md), [sign-in](desktop-sign-in.md), [Estate monitoring](desktop-estate-monitoring.md), [Estate execution topology](desktop-estate-execution.md), [hosted execution capture](estate-live-capture.md), [project management](desktop-project-management.md), [macOS packages](desktop-macos.md), [Windows signing](desktop-windows-signing.md) |
| Installer publication | [Desktop web downloads](desktop-web-downloads.md) |
| Installed CLI | [API clients](../clients/api/README.md), [CLI sign-in](cli-login-client.md) |
| Explorer, Estate and flight UI | [Implementation skills](implementation-skills/README.md), [semantic agent IDE direction](semantic-agent-ide-direction.md), [Estate execution topology handoff](estate-execution-topology-handoff/README.md), [flight experience handoff](flight-experience-handoff/README.md), [flight integration](flight-service-integration.md), [provider details](live-circuit-provider-details.md), [live circuit](../live-circuit/circuit/README.md), [observation altitudes](observation-altitudes.md), [naming vocabulary](canonical-scenario-blueprint.md) |
| Tools | [Live circuit tools](../tools/live-circuit/README.md), [retained requests](../tools/requests/README.md), [Git reconciliation](../tools/reconcile/README.md) |

## Proposals and designs

Not current behavior until an owner implements and verifies them:
[circuit-driven UI strategy](sidefx-circuit-driven-ui-strategy.md),
[requested workspace reads](declared-workspace-reads.md),
[Estate projection contract](estate-execution-topology-handoff/projection-contract.md),
[Explorer run evidence design](explorer-run-evidence-design.md),
[run evidence plan](run-evidence-implementation-plan.md) and [its analysis](run-evidence-plan/analysis/README.md),
[flight recording](sfx-flight-recording/intent.md),
[declarative UI product evolution](sfx-website-product-evolution/implementation-strategy.md),
[observation altitudes ideation](observation-altitudes-intent.md),
[observation altitudes plan](observation-altitudes-implementation-plan-2026-09-23.md) and [review](observation-altitudes-review.md),
[circuit layout plan](circuit-layout-flow-alignment-plan-2026-09-23.md),
[circuit event baseline](circuit-event-material-baseline-2026-09-23.md),
[replay timing fidelity](replay-timing-fidelity.md),
[Python source to capability specification](python-source-capability-authoring.md),
[home page design](home-page-design.md) and
[Explorer linear view design](explorer-linear-view-design.md).

## Dated records

Investigations, incidents, releases and requests. Each describes what was true on its date.

- Financial capability authoring: [13-capability analysis, 2026-11-08](analysis/financial-capability-authoring-2026-11-08/README.md), [per-capability evidence](analysis/financial-capability-authoring-2026-11-08/capabilities.md) and [SQL inspection map](analysis/financial-capability-authoring-2026-11-08/sql-map.md). Records the proven declaration workflow, canonical feature/scenario drift, qualified build-stage timing and delivery evidence.
- OV3 engineering research: [authoring history and reuse findings, 2026-11-07](analysis/ov3-authoring-history-2026-11-07.md), with a [repeatable capability creation procedure](analysis/ov3-authoring-history-2026-11-07.md#repeatable-capability-creation-procedure), [contract readbacks](analysis/ov3-authoring-history-2026-11-07/creation-contracts.json) and [retained evidence projections](analysis/ov3-authoring-history-2026-11-07/evidence.json). Includes the managed-conversation checkpoint, passing precedents, original financial-report continuation point and coverage limits.
- Investigations: [browser sign-in](analysis/browser-sign-in-2026-10-26.md), [declared observer](analysis/declared-observer-2026-11-01.md), [standalone API comparison](analysis/standalone-api-comparison-2026-10-31.md), [Estate node routing](estate-node-routing-review-20261026.md), [provider integration](provider-integration-2026-10-11.md), [cross-repository open items](cross-repository-open-items.md), [replay timing log](replay-timing-fidelity/timing-log.md), [circuit mapping trace](circuit-mapping-trace-2026-09-23/README.md).
- Failures: [browser acceptance 40367073439](browser-acceptance-failure-40367073439.md), [browser acceptance 2026-10-27](ci-browser-acceptance-2026-10-27.md), [evidence completion](ci-evidence-completion-2026-10-29.md), [retention delivery](ci-retention-delivery-2026-10-29.md), [session delivery](ci-session-delivery-2026-10-29.md), [durable acceptance](durable-acceptance-failure-40400381823.md), [Estate delivery](estate-delivery-failure-40418478341.md), [observer concurrency](staging-observer-concurrency.md).
- Releases and acceptance: [desktop milestone](desktop-ide-milestone.md), [desktop 0.2.2](desktop-release-0.2.2.md), [desktop 0.2.3](desktop-release-0.2.3.md), [landing acceptance](ui-landing-acceptance/README.md), [home and enrollment](website-home-enrollment.md), [staging verification audit](staging-verification-audit.md), which the SLA cites for gate qualification.
- Requests to other owners: [graph retention](request-per-root-run-graph-retention.md), [Node provider authority](request-sda-node-provider-authority-collision.md).
- Private Lab, September 2026: [live finance deployment](live-finance-deployment.md), [Lab input ownership](private-lab.md).
- [Article research](research-for-articles/) about other organizations. It is not a SideFX specification.

## Historical records

These describe retired surfaces. Do not treat them as current behavior.

- Retired website, removed 2026-10-07: [website design](website-design-spec.md), [architecture](architecture.md), [visual integration audit](visual-integration-audit.md), [capability execution](capability-execution.md), [capability readiness](capability-readiness.md), [media operations](media-operations.md), [Azure website deployment](azure-deployment.md), [revamp plan](live-circuit-platform-revamp.md).
- Composite staging host, retired 2026-11-01: [automatic staging deployment](automatic-staging-deployment.md), [staging runbook](live-circuit-staging-deployment.md), [kernel targets](kernel-target-deployment.md), [live verification](live-circuit-verification.md), [browser session contract](live-circuit-browser-session.md), [local desktop Estate](local-desktop-estate.md), [staging OpenTelemetry](staging-opentelemetry.md), [Grafana](grafana-oss.md), [API wrapper architecture](sfx-api-wrapper-architecture.md).
