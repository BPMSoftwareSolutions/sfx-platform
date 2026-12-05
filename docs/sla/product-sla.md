# SideFX platform service level agreement

**Status:** governing platform component agreement, version 1.4, effective 2026-12-05 at 17:59:43 UTC. **Owner:** sfx-platform.

This component agreement sits under the [product boundary and lifecycle contract](product-contract.md).
The [capability authoring SLA](authoring-sla.md) governs authoring across its owning boundaries;
its objectives are separate from the platform surface measurements in this component agreement.
It states what platform consumers promise and measures the shared change-independence objective.
It does not replace the estate, identity, API or kernel contracts, or claim end-to-end fulfillment.
The rationale and the 2026-11-07 architectural assessment are in
[Establishing the SLA](../Establishing%20the%20SLA.md). The objectives below are mirrored in
[slo-catalogue.json](slo-catalogue.json), which the tracker reads. Where this document and the
catalogue disagree, correct the catalogue to match this document and bump both versions together.

A target is not a claim that it is currently met. The report produced by
`node tools/slo/slo.mjs report` states attainment only for its qualified measurement groups,
coverage, catalogue revision and input evidence. It is not a product-wide success score.

## 1. Parties and scope

### Covered surfaces (owned by sfx-platform)

| Surface | What it includes |
| --- | --- |
| Hosted browser | The frontend image serving the governed hostname: Explorer, login, home, downloads, the same-origin session gateway, workspace reads and run relays. |
| Desktop | The SideFX Electron host, its session custody and its native publication path. |
| Installed CLI | The `sfx-api` command and the shared client modules under `clients/api/`. |
| Installer publication | The immutable desktop catalogue and the public download routes that deliver it. |

### Governed environment

Until a production environment is declared, the governed environment is staging. Objectives
apply to the hosted browser origin, the declared API origin and the desktop catalogue URL named
in the catalogue's `governedEnvironment`. Declaring a production environment is a change under §10.

### Not covered

These are outside the platform surface metrics. Their product obligations remain governed by
the [product contract](product-contract.md); exclusions do not cancel delivery obligations.

- The declared API's availability, latency and authentication decisions (sfx-api).
- Kernel delivery, capability execution, capability outcomes and evidence persistence
  (the API host, the runtime kernel, and the estate and identity databases).
- Demo capabilities, which are outside release acceptance.
- The isolated content delivery host from the OV3 content work. It is deployed to staging from
  the `codex/ov3-content-delivery` branch (PR #88) and is not on main. Its accountable host owner
  is now assigned to sfx-api by [content-delivery-boundary.v1](content-delivery-boundary.v1.json).
  This does not prove registration, migration or operational acceptance. Its service measurements
  join through §10 with owner/binding and qualification receipts; estate publication meaning remains estate-owned.

## 2. Definitions

**Accepted product change.** One independently accepted change to what the product does,
identified by a canonical estate acceptance identity and receipt. Merged changes and estate
revisions are supporting evidence, not substitute identities. Not commits, rows or flight steps. The unit is fixed when the change is
accepted, before it is classified.

**Platform-attributed failure.** An outcome where a covered surface did not do what this
agreement promises: timeout, connection failure, unexpected status, generic or blank 5xx,
wrong redirect, wrong revision, or silently substituted content.

**Named refusal.** A response carrying an uppercase disposition or error code that states the
unavailable operation. Examples from the gateway: `IDENTITY_UNAVAILABLE`, `UPSTREAM_UNAVAILABLE`,
`REVOCATION_UNCONFIRMED`, `CATALOG_UNAVAILABLE`, `DELIVERY_VERIFICATION_FAILED`. A named refusal
counts as good for explicit failure. Exclusion from availability additionally requires separate
dependency-attribution evidence naming the owner and matching the affected route and event.
A named platform error is still an availability failure. A wrong frontend revision cannot be
excluded by an upstream refusal. Unclassified attribution remains counted as failure.

**Release transaction.** One attempt to serve a new frontend image digest on the governed
hostname, from binding the digest until the revision is accepted or the previous digest is restored.

**Stranded release.** A release transaction that ends with the hostname serving neither the
accepted new digest with its protected-page boundary nor the restored previous digest.

**Window.** Rolling 30 days, rolling 90 days, or cumulative since the effective date, evaluated
at the report's as-of time.

**Observation.** An immutable versioned record with observation/event identities, catalogue
version/digest, environment targets, source, event/recording times, qualification and evidence.
Ratio samples can carry counts; change independence requires exactly one canonical accepted
change per record. See the [measurement contract](measurement-contract.md).

## 3. Objectives

| ID | Objective | SLI | Target | Window |
| --- | --- | --- | --- | --- |
| PLT-CHANGE-INDEPENDENCE | Change independence | Accepted product changes delivered without a consumer, host or kernel implementation change ÷ accepted product changes | ≥ 99.9% | Cumulative |
| PLT-BROWSER-AVAILABILITY | Hosted browser availability | Correct responses ÷ (correct responses + platform-attributed failures) on platform-owned public routes | ≥ 99.5% | 30 days |
| PLT-EXPLICIT-FAILURE | Explicit failure | Failures surfaced with a named refusal ÷ failures observed | 100% | 30 days |
| PLT-RELEASE-INTEGRITY | Release integrity | Release transactions ending accepted or restored ÷ release transactions | 100% | 90 days |
| PLT-RELEASE-RECOVERY | Release recovery time | Seconds from the first failed revision check to the restored previous digest | ≤ 600 s, every transaction | 90 days |
| PLT-READ-PURITY | Read purity | View opens, refreshes and selections that admitted no capability run ÷ view operations checked | 100% | 90 days |
| PLT-SESSION-BOUNDARY | Session boundary | Session checks where the bearer stayed out of script reach and logout revoked ÷ session checks | 100% | 90 days |
| PLT-OBSERVATION-FIDELITY | Faithful observation | Observed runs with no unreported stream gap and no outcome claimed without read-back ÷ observed runs checked | 100% | 90 days |
| PLT-INSTALLER-INTEGRITY | Installer integrity | Promoted catalogue entries whose delivered bytes match the published digest, with retained qualification and signature receipts ÷ promoted entries | 100% | 90 days |

### 3.1 PLT-CHANGE-INDEPENDENCE

- **Good:** the change was delivered entirely through estate and identity data. The consumer,
  host and kernel build identities did not change for it, or changed only for reasons unrelated
  to the change.
- **Bad:** any covered accepted product change required consumer, host or kernel implementation
  work, including ordinary, invariant or security repair, a primitive extension or a protocol
  revision. A boundary-correct implementation still consumes the allowance. Record the required
  components explicitly; an unrelated application release does not make the change bad.
- **Evidence:** accepted change identity, estate revisions, application build identities,
  delivery receipts and acceptance results.
- **Measurement status:** declared. Each accepted change is classified at acceptance and
  the estate's retained classification is imported with `record --file ... --changes ...`.
  A complete canonical accepted-change register fixes the denominator. Unknown identities,
  duplicates and inflated units are refused. Missing register coverage or unclassified changes
  cannot report attainment. There is no live register integration in this tool. Classification is by
  behavior, not by file, because one change can contain both kinds of edit; a change is bad if
  any part of the accepted product behavior required a consumer, host or kernel implementation change.
  Pure supporting work is outside this unit only with a scope receipt fixed before classification;
  mixed supporting/product work keeps the product change in scope. See [admission rules](change-admission.md).
- **Volume consequence:** at 99.9%, one exception is tolerated per 1,000 accepted changes. Until
  1,000 accepted changes have been classified since 2026-11-07, any single exception breaches
  this objective. The report states this. The allowance is not pro-rated to smaller volumes.

### 3.2 PLT-BROWSER-AVAILABILITY

- **Unit:** one probe sample of one platform-owned public route. The sampled routes are the
  protected-page redirect, the circuit root redirect, the login and home pages, the anonymous
  session read, the sign-in-required refusal, the explicit not-found response, the download
  page and the desktop catalogue read. The probe is read-only and never signs in.
- **Good:** expected status, redirect location, content type and body fields, and the expected
  frontend revision when one is specified.
- **Bad:** any platform-attributed failure.
- **Excluded:** a named 5xx refusal with separate attribution evidence identifying the dependency
  owner and matching the affected event/route. `CATALOG_UNAVAILABLE` alone is insufficient;
  a frontend revision mismatch remains a failure.
- **Measurement status:** acceptance-only (catalogue 1.3, 2026-12-03). `node tools/slo/slo.mjs probe`
  is the SLI. It runs only on demand, by dispatching `.github/workflows/slo.yml` (observations retained
  for 90 days) or locally. The owner removed the hourly schedule on 2026-12-03 to stop Actions spend, so
  attainment covers only the samples taken and is not continuous availability. App Service HTTP logs
  may be added as a second source under §10 and will be reported separately, never merged.
- **Deploy windows are not excluded.** A release that makes the hostname fail samples spends the budget.

### 3.3 PLT-EXPLICIT-FAILURE

- **Unit:** one observed failure on any covered surface.
- **Good:** the failure reached the user as a named refusal, an explicit unavailable state in the
  mounted pane, or an explicit non-zero CLI exit with a named code.
- **Bad:** a generic or blank error, a timeout with no disposition, a silently substituted
  result, or a pane that looks populated while the read failed.
- **Measurement status:** implemented for probe-observed failures; failures found in acceptance
  or reported as defects are recorded manually.

### 3.4 PLT-RELEASE-INTEGRITY and 3.5 PLT-RELEASE-RECOVERY

- **Unit:** one release transaction on the governed hostname.
- **Good:** the transaction ended with the new revision serving the protected-page redirect, or
  with the previous digest restored. A rejected release that was restored is good for integrity.
- **Bad:** a stranded release.
- **Recovery value:** seconds from the first failed revision check to the restored binding. The
  release script bounds this at forty checks of at most eleven seconds each before restoring.
- **Measurement status:** evidence exists per transaction in the workflow run and the release
  script's outcome. Recording is manual with `record` until the frontend workflow records it.

### 3.6 PLT-READ-PURITY

- **Unit:** one view open, refresh or selection checked in acceptance.
- **Good:** zero capability runs admitted and zero domain mutations caused by the operation.
  Operational access logging is allowed.
- **Bad:** any admitted run or mutation attributable to the operation.
- **Measurement status:** acceptance-only. Release acceptance and the live-circuit verifiers
  check this; each accepted release contributes its checked operations.

### 3.7 PLT-SESSION-BOUNDARY

- **Unit:** one session check in acceptance or in the gateway and desktop test suites.
- **Good:** the bearer was never readable by page script or the renderer; logout revoked the
  session upstream and the former credential was then refused; an expired or replaced session
  cleared private views and closed document windows.
- **Bad:** any exposure, any logout that left the credential valid, or any private view that
  survived the session.
- **Measurement status:** acceptance-only.

### 3.8 PLT-OBSERVATION-FIDELITY

- **Unit:** one run observed through the browser, desktop or CLI in acceptance.
- **Good:** every sequence gap was reported, a run ending was never shown as a confirmed outcome
  without read-back under the admitted run ID, and the displayed run ID matched the admitted one.
- **Bad:** a silent gap, an outcome claimed from the stream alone, or an identity mismatch.
- **Measurement status:** acceptance-only. Demo invocations are excluded.

### 3.9 PLT-INSTALLER-INTEGRITY

- **Unit:** one catalogue entry promoted to the public download routes.
- **Good:** independent download of the entry matched its published SHA-256, and its native
  qualification and signature receipts are retained with the publication.
- **Bad:** a byte mismatch, a missing receipt, or an entry served without native qualification.
- **Measurement status:** implemented in promotion. `deploy/desktop/catalog.mjs promote` writes
  `delivery-verification.json`; recording from that artifact is manual.

## 4. Measurement rules

1. **Denominators are fixed in advance.** The unit is defined in §3. Change independence uses
   all accepted identities in a complete estate register covering the entire window. Splitting
   units, omitting difficult changes or excluding them retrospectively is prohibited. An
   acceptance record without classification remains an explicitly unclassified denominator unit.
2. **Missing evidence is not success.** Records require evidence and qualification. Change
   records additionally require acceptance/classification receipts, estate revisions, build
   identities for consumer/host/kernel, delivery receipts and acceptance results. Missing
   coverage or unverified evidence reports *incomplete*; no applicable measurements reports
   *unevaluated*. Neither is *met*. Reference validation does not verify an external receipt's truth.
3. **Attribution is separate from explicitness.** A named error is not proof of dependency
   ownership. Availability exclusions require owner, reason and independent attribution evidence.
   Probes default to counting named failures. Corrections append a new observation with
   `supersedes`, reason and evidence; the previous record is never edited. Forks are rejected.
4. **Sources and environments are separate.** Each ratio/bound is scoped to objective, source,
   exact environment targets and catalogue revision. Non-governed targets are labelled and do
   not contribute to the governed summary. Sources are never merged into one ratio.
5. **Event time and knowledge time differ.** `observedAt` selects the event window;
   `recordedAt` determines which evidence/correction was known at the report's as-of time.
   Late records do not rewrite an earlier as-of result.
6. **Baseline evidence requires qualification.** Original v1 records are preserved byte-for-byte
   under `baselines/v1/`. Qualified projections cite those bytes and a review reason. Demo and
   retired composite evidence is out of scope; unsupported aggregates are unverified. Withheld
   records remain visible and are not counted as successful samples or dependency exclusions.
   Qualified pre-effective events may enter rolling windows; cumulative counting starts on
   2026-11-07. Baseline qualification is known only from its recorded time.
7. **Reports are reproducible projections.** `report` binds the catalogue digest, exact as-of
   time and input digests. Retain those inputs with closed reports. Replays are idempotent;
   conflicting observations or reused event identities are rejected.

## 5. Exception allowance and budget policy

The platform availability/recovery targets and response policies below are separate component
policies. They are not mathematical consequences of the 99.9% change-independence objective.

- For a ratio objective below 100%, the allowed bad count in a window is
  `floor(total × (1 − target))`, and the remaining budget is that allowance minus the bad count.
- Objectives at 100% have no allowance. One bad outcome breaches them.
- Zero remaining allowance is not a breach by itself. Project each covered implementation unit
  against the complete cumulative register. When that projection exceeds allowance, or when
  coverage is unknown, use the scoped exception rules below. A budget exception never permits
  a boundary violation, failed acceptance, retrospective exclusion or a fabricated attainment claim.

| Objective | Required response |
| --- | --- |
| Change independence | Boundary violations require extraction/repair regardless of allowance. A boundary-correct covered implementation change with exceeded or unknown projected budget requires a candidate-scoped, expiring exception from the product authority or an existing applicable delegate, plus a linked corrective obligation. Scheduling alone is insufficient. Record the unit as bad and retain any breach. Estate-only and supporting work do not consume implementation allowance. |
| Browser availability | Frontend releases are limited to changes that address the cause until the 30-day attainment is back above target. |
| Release integrity or recovery | No further frontend releases until the stranded or slow transaction is explained and the release path is fixed. The fix is the first release allowed. |
| Explicit failure, read purity, session boundary, observation fidelity | The affected surface is treated as not accepted. The next release of that surface must carry the acceptance evidence that the failure is corrected. |
| Installer integrity | The affected catalogue entry is withdrawn. Public immutable source copies remain accessible as the publication policy requires. |

Apply these release responses to the candidate's affected surfaces and declared acceptance
obligations. Relevant failed criteria require repair; missing relevant evidence requires an
explicit obligation. A corrective candidate can proceed with scoped remediation evidence and
applicable authority. An unrelated historical evidence gap does not create a blanket hold.
Existing valid delegation satisfies authority without redundant approval. The [admission policy](change-admission-policy.v1.json)
defines disposition order; `report --strict` is not a candidate admission gate.

## 6. Reporting and review

- The attainment report is produced on the first working day of each month for the previous
  month and committed under `docs/sla/reports/` as `<yyyy-mm>.md`, generated by the tracker and
  signed by the owner in the commit. Retain the exact catalogue snapshot, ledger input set and
  accepted-change register alongside it. Include incomplete and unevaluated measurement groups.
- No probe runs on a schedule. A failed on-demand probe sample is a platform-attributed failure
  until an evidence-backed attribution correction says otherwise.
- Each report names the objectives whose measurement status is still *acceptance-only* or
  *declared*, so that unmeasured promises are never read as met.

## 7. Breach response

A breach is recorded as an observation with `bad` outcomes and evidence, then handled with the
structured dispositions in the proposal's failure rules:

| Disposition | Use |
| --- | --- |
| Retryable | The failure cleared on retry under the surface's declared policy. Record it; it still counts. |
| Effect uncertain | A write may have happened without a response. Reconcile under the existing effect identity before any repeat. |
| Dependency missing | The cause is in an uncovered component. Open or resume the linked obligation with its owner and record the exclusion. |
| Authority required | The fix needs an authority the platform does not hold. Retain the work and name the missing authority. |
| Revision conflict | The objective or measurement was changed under §10 while the window was open. Re-read, reconcile and report both versions. |
| Cancelled | The objective was withdrawn under §10. Retain its history. |

## 8. What the report may claim

The report states attainment per objective, source, environment, revision and window, with counts and evidence
references. It does not state that the API, the kernel or a capability met any objective; those
are outside this agreement. An architectural assessment, such as the one in the proposal, is not
a measured attainment and must not be entered as one.

## 9. Obligations between components

The normative [product contract](product-contract.md#boundary-contracts) specifies payloads,
authority, effects and receiver obligations; its invariant and lifecycle sections specify
predicates, enforcement, evidence, legal transitions and failure/revision rules. This table is
a component summary, not a replacement for those contracts.

| Component | Obligation under this agreement |
| --- | --- |
| Estate database | Preserve published contracts. Compatible variation of workflows, schemas, models, decisions, presentation compositions and lifecycle policies must not require a consumer, host or kernel implementation change. Supply available actions, eligibility reasons and recovery dispositions as data. |
| API host | Refuse unavailable operations with a named code. Keep session read, logout and revocation semantics stable. Provide stream cursors and gap signals. Provide run read-back by ID. Only independently attributed dependency failures are excluded from platform availability. |
| Identity database | Establish verified identities, scope, expiry and revocation facts. |
| Runtime kernel (SDA kernel) | Execute the declared mechanics and report actual execution. |
| SFX platform (browser, desktop and CLI) | Support compatible variation without feature-specific changes. Fail explicitly. Preserve identities, revisions, digests and receipts. Mount panes before reading. Never admit a run from a read. |

## 10. Changing this agreement

- Changing an objective, a window, a unit or an attribution rule changes this document's version
  and the catalogue's `version`, takes effect from a stated date, and never re-scores a closed window.
- Retain immutable catalogue snapshots under `catalogues/`. The current catalogue must match its
  snapshot digest. Observations bind a snapshot version/digest. `report --as-of` selects the
  effective revision; `--catalogue-version` explicitly selects an already-effective retained
  revision. Other revisions are reported separately, never interpreted using newer rules.
- Version 1.0 is retained for provenance. Version 1.1 corrects measurement admission and scope;
  its qualified baselines do not retroactively create a v1.0 attainment claim. A correction to a
  closed report is a new, labelled report with new input digests; never overwrite the closed artifact.
- Version 1.2 makes implementation-repair counting explicit and binds candidate disposition to
  the admission contract. The 99.9% target and cumulative start are unchanged. Existing baseline
  observations remain bound to 1.1 and are reported with `--catalogue-version 1.1`; they are not
  silently carried forward or rescored under 1.2. New coverage remains explicitly unevaluated.
- Version 1.3 (2026-12-03) removes the hourly scheduled probe at the owner's direction, to stop
  GitHub Actions spend. PLT-BROWSER-AVAILABILITY becomes acceptance-only: the probe runs only on
  demand. Targets, windows and the cumulative start are unchanged; earlier observations stay
  bound to their own revision.
- Version 1.4 takes effect at the first verified observation of the [deployed gateway](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/47550898196)
  on 2026-12-05 at 17:59:43 UTC. The staging API origin is `https://api-staging.sidefx.io`.
  The browser origin, targets and cumulative start remain unchanged. Earlier observations
  retain their original environment and catalogue.
- Adding a surface, such as the content delivery host, adds its objectives with their measurement
  status declared honestly.
- `node tools/slo/slo.mjs validate` must pass after every change to the catalogue or the ledger.

## 11. Related records

- [Establishing the SLA](../Establishing%20the%20SLA.md): boundary rules, invariants, lifecycle
  protocol and the 2026-11-07 assessment of this tree.
- [Frontend release](../frontend-release.md): the 2026-11-01 cutover evidence seeded into the ledger.
- [Staging verification audit](../staging-verification-audit.md): gate qualification requirements
  that acceptance-only objectives inherit.
- [Desktop web downloads](../desktop-web-downloads.md) and the dated desktop publication records.
- [Estate live monitoring](../desktop-estate-monitoring.md): gap and reconnect behavior behind
  observation fidelity. A historical record since the Estate workspace retired on 2026-12-03.
- [Staging OpenTelemetry](../staging-opentelemetry.md) and [Grafana OSS](../grafana-oss.md):
  reader telemetry for the retired composite API. Not an SLI source for the current frontend image.
