# Product contracts and platform SLO tracking

The product contract governs [canonical Gherkin for every repair](product-contract.md#canonical-gherkin-starts-every-repair)
and [deterministic Transform checkpoints](product-contract.md#deterministic-transform-checkpoints).
The authoring SLA defines the [required evidence](authoring-sla.md#repair-and-resumption-evidence).
The product contract also requires that [every tool is a deterministic SEJ project in Project code](product-contract.md#every-tool-is-an-sej-project-in-project-code). A script may only check.

| File | Purpose |
| --- | --- |
| [Outcome contracts determine success](agent-loop-verifications/2026-11-09-outcome-contract-success/README.md) | Dated evidence for the 2026-11-09 owner decision: the MSFT capability returned its declared success outcome before an unauthorized 0.8 confidence gate stopped delivery; all 453 capability documents declare an outcome contract (450 decidable); the declaration alone judged 509 of 594 working-network calls; 61 returns in 8 capabilities do not name their declared contract. Inspectable SQL, offline analyzer and outputs. |
| [OV3 working network (v75) foundation](agent-loop-verifications/2026-11-09-ov3-working-network/README.md) | Dated record: restored v75/v76 estates and 928 native OV3 traces. Six foundational invariants of the working network, each with its boundary contracts (present, open, empty or missing), downstream consumer, measured variability and held checks; level responsibilities (DeepSeek UX, System One helper, business capabilities) and the typed loop's changes. Inspectable SQL, offline analyzers and outputs. |
| [MSFT / EV2 two-turn regression](agent-loop-verifications/2026-11-08-msft-ev2-regression.md) | 38 historical two-turn EV2 lookups; current entry/lock failures; separate selector-budget loop; two-turn restoration is the first repair criterion. Includes executable evidence queries and calculations. |
| [Entry-recovery native verification](agent-loop-verifications/2026-11-08-entry-recovery-verification.md) | Exact installation and accepted-objective proof; business-selection budget rejection and two MSFT lock timeouts; remaining obligations and retained evidence. |
| [Objective and route taxonomy](objective-routing-taxonomy.md) | Foundational universal and per-route invariants, allowed variation, deterministic structure, feature/UX traceability and evidence-qualified implementation gaps. |
| [product-contract.md](product-contract.md) | Product-wide boundaries, authority/effects, invariants, variability, [documentation discoverability](product-contract.md#documentation-discoverability) and canonical estate lifecycle. |
| [capability-catalogue.md](capability-catalogue.md) | The API capability catalogue's intended design and SLOs: store, index and pointer, discovery, loading, publication, activation and rollback, and what the person sees of verification. Departures on 2026-12-17 are recorded as defects. |
| [capability-catalogue.v1.json](capability-catalogue.v1.json), [contracts/](contracts/) and [capability-catalogue-observations/](capability-catalogue-observations/) | The catalogue contract bound end to end: backend objects and operations with pinned schemas, UI surfaces and the signals they draw, and each objective's measure. Conformance is computed from the observation ledger (`node tools/slo/capability-catalogue.mjs report`) and held by `tools/slo/capability-catalogue.test.mjs`. |
| [authoring-sla.md](authoring-sla.md) | Core authoring service: evidence-linked invariants, boundaries, forward-only progress, controlled variability and regression-based blocker criteria. |
| [Authoring workloads](authoring-workloads.md) and [workload catalogue](authoring-workloads.v1.json) | Original and repair workload contracts, state capacity/recovery requirements, SLO linkage, original-delivery repair obligations, independent readback and proposed per-unit budgets. |
| [objective-turn-control.md](objective-turn-control.md) | Natural-language entry to a structured objective; downstream variability reduction and invariant preservation; observed System One routing, bounded generative variation, recovery and open controller debt. |
| [agent-loop-slis.md](agent-loop-slis.md) | Governing loop-control and progress-integrity SLOs, diagnostic/performance indicators, counting rules and coverage limits. |
| [agent-loop-baseline-2026-11-08.json](agent-loop-baseline-2026-11-08.json) | Exact failed-run diagnostic baseline and reproducible calculations; not rolling-window attainment. |
| [Post-installation loop verification](agent-loop-verifications/2026-11-08-control-verification.json) | Actual System One turn-selection evidence, selected DeepSeek variability roles, and the state-storage failure preventing full runtime verification. |
| [Resumed loop observations](agent-loop-verifications/2026-11-08-resumed-control-observations.json) | Partial resumed-run evidence: repaired storage phase, in-loop System One selection, confidence rejection and the unproved DeepSeek execution path. |
| [Structured-objective native verification](agent-loop-verifications/2026-11-08-structured-objective-native-verification.md) | Same-request resumption, actual bounded DeepSeek entry execution, preserved objective, rejected provenance error and confidence-gated recovery. Downstream narrowing remains unverified. |
| [authoring-evidence.v1.json](authoring-evidence.v1.json) | Historical run/flight anchors, connected altitude chains, claim limits and actionable verification tasks. Missing verification is not a blocker. |
| [authoring-objectives.v1.json](authoring-objectives.v1.json) | Governing authoring SLOs, including 100% Authoring Completeness, and separately identified performance proposals; not yet consumed by the platform tracker. |
| [authoring-completeness-profile.v1.json](authoring-completeness-profile.v1.json) | Required and conditional readiness checks, applicability, evidence and forward-repair rules owned by the estate. |
| [authoring-completeness-evidence.v1.json](authoring-completeness-evidence.v1.json) | Actual catalogue omission and lineage readback behind Authoring Completeness; diagnostic evidence, not claimed window attainment. |
| [authoring-slis.md](authoring-slis.md) | Authoring timing, completeness, rework, recovery, compute and coverage indicators; repeatable historical analysis and continuous improvement. |
| [Authoring SLI baselines](authoring-sli-baselines/README.md) | Measured historical draft/build durations, failures, provenance and explicit coverage; full-authoring timing requires the canonical admission/qualification join. |
| [Authoring SQL inspection](authoring-sql-inspection/README.md) | Executable SQL, field-level report mapping, expected results and live reconciliation for the authoring-history and SLI reports. |
| [change-admission.md](change-admission.md) | Ordered candidate dispositions, primitive qualification, repair counting, exceptions and working-tree application. |
| [change-admission-policy.v1.json](change-admission-policy.v1.json) | Data-defined decision rules consumed by the offline assessment checker. |
| [git-comparison-receipt.md](git-comparison-receipt.md) | Reusable Git reconciliation collector, versioned evidence and assessment scope binding. |
| [scratch-tool-audit-2026-11-07.md](scratch-tool-audit-2026-11-07.md) | Complete scratch-folder inventory and disposition of source-export, submission and comparison utilities. |
| [Retained requests](../../tools/requests/README.md) | Generic installed-CLI submission/read bookkeeping with immutable inputs and per-attempt evidence. |
| [Run call-chain inspection](../../tools/run-inspection/README.md) | Identity SQL inspection with only `@run_id`; automatic call-row projection, historical backfill and source provenance. |
| [primitive-inventory.v1.json](primitive-inventory.v1.json) | Source-supported primitive IDs/versions and qualification requirements for actual target builds. |
| [content-delivery-boundary.v1.json](content-delivery-boundary.v1.json) | Assigned host/provider/estate/identity/consumer responsibilities for content delivery. |
| [product-sla.md](product-sla.md) | Platform component objectives, measurement rules and response policies. |
| [measurement-contract.md](measurement-contract.md) | Evidence projection, canonical accepted-change register and versioning contract. |
| [slo-catalogue.json](slo-catalogue.json) | Current machine-readable platform objectives. |
| [catalogues/](catalogues/) | Retained catalogue snapshots; current data must match its snapshot. |
| [ledger/](ledger/) | Qualified v2 observations. Corrections append new records; never edit prior evidence. |
| [baselines/README.md](baselines/README.md) | Qualification decisions and untouched original v1 records. |
| `reports/` | Closed generated reports and exact input snapshots, once a reporting period closes. |

The Node tracker is a generic consumer of retained evidence. It does not accept product changes,
orchestrate OV3, verify external authority, or implement estate lifecycle decisions. No live
accepted-change register is fabricated here. Until an estate readback covers the window, change
independence cannot report attainment.

```powershell
node tools/slo/slo.mjs validate
node tools/slo/slo.mjs report
node tools/slo/slo.mjs report --json --strict
node tools/slo/slo.mjs probe --out artifacts/slo
node --test tools/slo/slo.test.mjs
node --test tools/slo/change-admission.test.mjs
node tools/slo/slo.mjs check-change --file <estate-assessment.json> --json
```

`--strict` exits 1 for a governed group that is breached or incomplete. An unevaluated group is
printed as unevaluated, never met. The summary counts measurement groups, not product guarantees.
Nothing schedules the probe: it runs when `.github/workflows/slo.yml` is dispatched or when run
locally. Local tests use fixtures, not live probe observations.

`check-change` validates supplied estate facts against policy data. It neither authenticates
receipts nor grants authority, merges code or writes acceptance. Only the owning authority can
admit the pinned candidate. Missing unrelated baseline evidence does not decide its disposition.
Catalogue 1.2 does not rescore the 1.1 baseline; use the explicit retained revision to read it.

For a normal platform observation, supply stable observation and event identities from the
source receipt. The simple command targets the catalogue's governed environment:

```powershell
node tools/slo/slo.mjs record --id release-123-integrity --event release-123 `
  --slo PLT-RELEASE-INTEGRITY --good 1 --subject "Frontend release <revision>" `
  --source release-automation --at <event-time-iso> --evidence <retained-release-receipt>
```

For canonical change acceptance, corrections, attribution exclusions, other environments, or
baseline qualification, import a complete structured record under the measurement contract:

```powershell
node tools/slo/slo.mjs record --file <observation.json> --changes <estate-register.json>
node tools/slo/slo.mjs report --changes <estate-register.json> --as-of <register-through-time>
```

`--changes` is mandatory for importing a change-independence record. Each record must reference a
register entry and its acceptance receipt, and carry the estate's classification, revisions,
consumer/host/kernel builds, delivery and acceptance evidence. The exporter supplies these data;
the CLI does not invent an acceptance identity from a PR or subject string.

Pass `--observations <directory>` repeatedly to include downloaded probe artifacts. Identical
replays are counted once; ID conflicts and duplicate event identities are rejected. Ratios remain
separate by source, environment target set and catalogue revision. An explicit probe `--origin`
override gets a separate environment and cannot increase staging attainment.

```powershell
node tools/slo/slo.mjs report --as-of 2026-11-07T14:00:00Z --catalogue-version 1.1
```

Historical reports select the already-effective retained catalogue. Keep the exact observations,
register and catalogue with a closed report; the JSON/Markdown output records their digests.
Later corrections use a new ID, `supersedes`, a reason and a later `recordedAt`. They cannot alter
what an earlier as-of report knew.
