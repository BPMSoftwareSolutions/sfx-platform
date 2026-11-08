# Change admission and working-tree disposition

**Version:** 1.0, effective 2026-11-07. **Lifecycle owner:** sfx-embody.
This is the deterministic admission contract under the [product contract](product-contract.md),
mirrored in [policy data](change-admission-policy.v1.json). It does not add a host or consumer
workflow. Canonical assessments, authority, obligations and acceptance remain estate/identity data.

## Rules that do not require another architectural choice

1. **Boundary integrity precedes budget.** A budget allowance or delegated exception cannot
   authorize estate meaning in consumer, host or kernel implementation. Domain routing,
   lifecycle, eligibility, recovery and fulfillment decisions must be extracted to the estate.
2. **Qualify mechanics against actual supported primitives.** The [source inventory](primitive-inventory.v1.json)
   supplies concrete IDs, versions, constraints and source evidence. The estate retains its
   authoritative inventory readback for the actual target builds. To add a primitive, prove the
   required behavior cannot be composed from existing primitives, define the smallest generic
   extension, and demonstrate invariant preservation and declaration variability. A new name,
   article type or profile is not proof that a primitive is missing.
3. **Assign delivery ownership explicitly.** The [content-delivery boundary](content-delivery-boundary.v1.json)
   assigns accountable host ownership to sfx-api, provider implementation to its declared provider,
   lifecycle/profile meaning to sfx-embody, identity facts to the identity database (written today through sfx-dal, legacy debt) and consumer UX to sfx-platform.
   First compare existing published mechanisms against those operations. Operational registration
   and receipts remain required; an unregistered binding becomes a named implementation obligation,
   not an unresolved ownership debate.
4. **Count implementation changes consistently.** Every covered accepted product behavior change
   requiring consumer, host or kernel implementation work is `implementation-change`: feature,
   ordinary bug fix, invariant/security repair, primitive extension or protocol revision. Being
   architecturally correct does not make a change estate-only. Unrelated builds do not count.
5. **Scope is fixed before classification.** Product behavior includes functional and nonfunctional
   behavior and repairs. Pure explanatory documentation, evidence import and offline maintenance
   tooling with no delivered product behavior are supporting work; their exclusion requires a
   scope receipt. Mixed supporting/product work keeps the product change in scope. Do not split
   units or change scope after seeing the outcome. Reconciliation of identical already-integrated
   bytes creates no new accepted unit. Git integration alone does not establish delivery.
6. **Only relevant obligations govern the candidate.** Its acceptance contract identifies affected
   surfaces and required predicates before verification. Failed applicable criteria require repair;
   missing criteria evidence requires a named obligation. A historical installer or session evidence
   gap on an unrelated surface does not block this candidate. Resolving an applicable release hold
   requires remediation evidence, not merely scheduling a task. A global report exit code is not
   a candidate admission decision.

## Budget and authority

Project the cumulative allowance after adding this independently accepted unit. Zero remaining
allowance is not itself a breach and does not stop estate-only work. A covered implementation
change within the projected allowance still needs ordinary authority and all invariants.

If its projected allowance is exceeded or coverage is unknown, a boundary-correct implementation
change needs a candidate-scoped, expiring budget exception plus a linked corrective obligation.
The product authority or an existing applicable delegate can issue that receipt. This is not a
mandatory new human approval: use already-recorded delegation when it covers the effects and
exception. The exception cannot waive boundary integrity or failed acceptance and cannot relabel
the unit as good, erase a breach, or assert attainment with unknown coverage. Retain it with the
canonical change. The estate owning admission verifies issuer, scope, expiry and provenance.

Estate-only work and supporting work do not consume implementation allowance. They still satisfy
their own authority, boundary and acceptance obligations. Missing global measurement data does
not prevent resolving an ownership violation or continuing qualifying repairs.

## Ordered dispositions

The policy evaluates boundary violations first, then integration, failed acceptance, missing
contracts/evidence, relevant release holds, authority and budget. It emits one primary disposition
and retains named obligations. A combined PR must satisfy every coherent candidate it contains.

| Disposition | Required next action |
| --- | --- |
| `ESTATE_EXTRACTION_REQUIRED` | Retain useful consumer mechanics; move misplaced meaning to the estate or repair the violated boundary. No exception bypasses this. |
| `ALREADY_INTEGRATED` | Reconcile against the referenced main revision; no duplicate merge or acceptance unit. Still investigate any known boundary violation. |
| `REPAIR_REQUIRED` | Owner repairs the candidate's failed acceptance or applicable release hold and supplies fresh evidence. |
| `OBLIGATION_REQUIRED` | Retain the original request and identify the missing scope, binding, primitive qualification or acceptance evidence and its owner. |
| `AUTHORITY_REQUIRED` | Resolve precisely missing admission or budget authority; reuse valid delegation. |
| `READY_FOR_OWNER_ADMISSION` | Owning authority verifies the evidence and admits exactly the pinned candidate. This is not acceptance, deployment or fulfillment. |

## Assessment transport and local qualification

`node tools/slo/slo.mjs check-change --file <estate-assessment.json> --json` validates a projection
of the estate's assessment against the data policy. It performs no source-code classification,
receipt authentication, execution, merge or ledger write. `locallyQualified: true` is conditional
on the supplied facts; only the owning authority can authenticate them and admit the change.
The command exits zero only for `READY_FOR_OWNER_ADMISSION`, and one for all other dispositions
or invalid input. Existing `report --strict` remains a measurement diagnostic, not this gate.

For local Git evidence, use the [versioned comparison collector](git-comparison-receipt.md) and
pass `--comparison <receipt.json>`. Bind `evidence.integration.comparisonReceipt` to its digest
and `comparisonScope` to its base/snapshot/main commits and scope digest. The checker validates
the receipt and the integration fact. This covers the explicit candidate scope only; matching
file bytes alone do not establish delivery or replace the estate assessment.

The `sidefx.change-assessment.v1` envelope contains:

- `candidateId`, `candidateRevision`, `candidateDigest`: one immutable scope/effect manifest;
  all assessment, authority and exception receipts bind to this identity and digest.
- `issuer`, `actor`, `assessmentReceipt`: verified estate/identity provenance references.
- `policyDigest`, `inventoryDigest`, `bindingsDigest`: exact policy and target-build inventory/
  component binding snapshots. Digests use `tools/slo/catalogue.mjs` canonical JSON hashing.
- `assessedAt`, `validUntil`: ISO timestamps with offsets. Validity cannot exceed any authority
  or exception receipt's expiry; revocation must also be checked by the actual admission owner.
- `facts`: every enumerated fact in the JSON policy. Unknown/missing facts remain explicit.
- `evidence`: keyed by fact, containing the named receipt fields specified in policy. For example,
  `primitives` cites `inventoryReadback` and `qualificationReceipt`; `exception` cites
  `authorizationReceipt` and `correctiveObligation`. Fact receipts bind to the same candidate,
  environment, target builds and inventory/binding revisions. References alone are not proof.

CI validates the policy and its decision tests. This does not register an estate capability or
install a repository-wide branch-protection gate. The published contract lets the estate issue
the same canonical decision for humans and agents through existing authority and lifecycle.

## Disposition of the reviewed dirty working tree

The 2026-11-07 comparison found 47 files identical to `main` and 77 other dirty files. These are
file counts, not canonical changes. Preserve the original working copy until coherent scopes
and dependency closures have been reconciled. The following are assessments, not acceptance receipts:

| Behavior | Contract disposition / owner |
| --- | --- |
| Bytes already on main, including SLA/SLO files and prior observer fixes | `ALREADY_INTEGRATED`; reconcile to the pinned main revision without redelivery. |
| `hosted-acceptance.mjs` capability dispatch and T4/T7 fulfillment calculations | `ESTATE_EXTRACTION_REQUIRED`; sfx-embody owns meaning, platform retains generic transport/receipt validation. |
| Browser publication eligibility/recovery and client delivery verdicts | `ESTATE_EXTRACTION_REQUIRED`; estate composes decisions and verification, consumer displays declared actions/results. |
| Named rendering-profile branches and embedded environment selection | `ESTATE_EXTRACTION_REQUIRED` for domain profile policy; consumer/host retain invariant enforcement and consume trusted deployment/security declarations. |
| `deploy/content` hosting mechanics | `OBLIGATION_REQUIRED`; sfx-api owns reuse qualification and published host binding under the specified boundary; estate policy must be extracted before promotion. |
| Generic session, sandbox, native download, layout and stream mechanics | Qualify under existing primitives; missing relevant acceptance evidence is an obligation. Covered implementation repairs count against allowance when independently accepted. |
| Build/install changes and tests containing mixed mechanics and policy | Split by owning behavior and dependent candidate scope; packaging does not change ownership. |
| Investigation notes and offline utilities | Preserve as supporting records when scope evidence establishes no delivered product behavior; do not record synthetic acceptance. |

The driver of the next estate step is natural language to the OV3 workflow, carrying the retained
request, candidate identities and these contract references. OV3 owns capability discovery,
canonical feature/DSL/workflow/flight creation for missing routes, evidence and resumption. This
contract does not substitute local tooling for that engineering lifecycle.
