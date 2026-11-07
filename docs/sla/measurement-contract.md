# SLO evidence projection contract

**Version:** 2, effective 2026-11-07. **Consumer:** `tools/slo/`.
**Authority:** the estate owns canonical acceptance/classification and supplies a retained readback;
component owners supply their own observations and receipts. This is a published file/export
shape for the current tracker, not a new API endpoint or proof of live estate registration.

## Observation envelope

`sidefx.sli-observation.v2` requires:

| Field | Meaning and constraint |
| --- | --- |
| `observationId` | Stable identity of this immutable observation; identical replay is idempotent, conflicting bytes are refused. |
| `eventId` | Stable measured-event identity, independent of observation/retry IDs. Unique per objective/source/environment/catalogue revision except an explicit correction chain. For change independence this equals `change.acceptedChangeId`. |
| `catalogueVersion`, `catalogueDigest` | Exact retained catalogue. Digest is SHA-256 of UTF-8 JSON with recursively sorted object keys and array order preserved (`measurementBinding` in `tools/slo/catalogue.mjs`). |
| `environment` | Exact target set: `name`, `hostedBrowserOrigin`, `apiOrigin`, `desktopCatalogUrl`. Different sets never pool, even with the same name. |
| `slo`, `source`, `subject` | Known objective, source (`acceptance`, `probe`, `release-automation`, `retained-record`, `manual`), human description. Subject is not an acceptance identity. |
| `observedAt`, `recordedAt` | ISO timestamps with time zones. Event time selects the window; recording time controls as-of knowledge. Recording cannot precede the event. |
| `evidence` | Nonempty retained references. Presence/shape checking does not authenticate or dereference them. |
| `qualification` | `{status, reason, evidence}`. Status is `eligible`, `out-of-scope` or `unverified`. Demo evidence must be out of scope. |
| `good`, `bad`, `excluded` | Nonnegative integer ratio counts. Bad requires `attribution`: `platform`, `dependency` or `unclassified`. Excluded requires independent attribution below. |
| `value` | Nonnegative finite value for a bound objective; cannot be combined with ratio counts. |
| `supersedes`, `correctionReason` | Optional correction naming an earlier observation. Must retain the same event, source, environment, revision and event time; record later. Forks and missing predecessors are refused. |

An exclusion is allowed only for platform browser availability, with
`exclusion: {owner, reason, evidence: [...]}`. A named response proves explicitness only.
The read-only probe counts a named failure unless a separately supplied attribution receipt
matches its sample, declared dependency and error code. It never excludes revision mismatch.
Offline attribution corrections use the full observation envelope; the response code alone is
not attribution evidence. An explicitly reported internal error can be bad for availability and
good for explicit failure at the same time.

Out-of-scope and unverified records are displayed separately, not silently converted to
dependency exclusions. Unverified records prevent a group from claiming `met`.

## Accepted-change observation

`PLT-CHANGE-INDEPENDENCE` permits source `acceptance`, eligible qualification, exactly one
`good` or `bad` unit, and zero exclusions. `change` requires:

```json
{
  "acceptedChangeId": "<canonical estate acceptance identity>",
  "classification": "estate-only",
  "classificationReceipt": "<retained classification receipt>",
  "requiredImplementationChanges": [],
  "acceptanceReceipts": ["<receipt matching the register entry>"],
  "estateRevisions": ["<retained estate/identity revision>"],
  "deliveryReceipts": ["<retained delivery readback>"],
  "acceptanceResults": ["<criterion-level acceptance evidence>"],
  "buildIdentities": {
    "consumer": {"before": "<build>", "after": "<build>", "evidence": ["<build receipt>"]},
    "host": {"before": "<build>", "after": "<build>", "evidence": ["<build receipt>"]},
    "kernel": {"before": "<build>", "after": "<build>", "evidence": ["<build receipt>"]}
  }
}
```

Classification is `estate-only` for good or `implementation-change` for bad, including justified
new primitives and ordinary, invariant or security repairs. Catalogue 1.2 also requires
`change.requiredImplementationChanges`: an empty array for estate-only, or a unique nonempty
subset of `consumer`, `host`, `kernel` for implementation-change. The original product scope
receipt determines coverage before classification. A supporting-only record is not inserted as
a good accepted product change. The estate determines whether unrelated build changes affected this feature;
the tracker does not infer domain causality from differing build strings. All evidence categories
are required for either outcome. The JSON above is a shape illustration, not a real receipt.

## Canonical accepted-change register

Supply an independently retained read/export, including every in-scope accepted change from
the cumulative start through the report time. There is no local substitute based on whichever
classifications happen to have been entered.

```json
{
  "schema": "sidefx.accepted-change-register.v1",
  "snapshotId": "<immutable estate readback identity>",
  "authority": "<verified owning authority reference>",
  "evidence": ["<retained complete register readback>"],
  "catalogueVersion": "1.1",
  "catalogueDigest": "<digest from measurementBinding>",
  "environment": {
    "name": "staging",
    "hostedBrowserOrigin": "https://sidefx-web-staging.azurewebsites.net",
    "apiOrigin": "https://sfx-api-test.azurewebsites.net",
    "desktopCatalogUrl": "https://sfxdesktop878efc24.blob.core.windows.net/desktop-catalog/current.json"
  },
  "coverage": {
    "from": "2026-11-07T00:00:00Z",
    "through": "<export watermark, ISO timestamp>",
    "complete": true
  },
  "changes": [
    {"acceptedChangeId": "<canonical identity>", "acceptedAt": "<ISO timestamp>", "acceptanceReceipt": "<retained receipt>"}
  ]
}
```

The register owns the denominator. A classification must match the registered identity, time
and acceptance receipt. Duplicate entries or unknown classifications are refused. Missing
classifications are reported as unclassified units; absent, partial or stale coverage cannot
yield attainment. `coverage.complete` is the exporting authority's attestation, not something
the tracker can establish by inspecting a selected list. Preserve the export receipt and digest.

## Revision and reporting rules

The current catalogue mirrors an immutable snapshot in `catalogues/`; validation refuses drift.
Each observation pins its snapshot. Default report selection uses catalogue `effectiveAt`, with
`effectiveFrom` retaining the cumulative start. `--catalogue-version` selects an already-effective
older revision without reinterpreting it. Different revisions never share a ratio. A reporting
period spanning a policy change must retain separate revision reports; there is no implied pooled
product result. A changed cumulative scope/start or carry-forward rule requires a declared policy
revision and complete register coverage, not silently rebinding old observations.

Reports show independent source/environment groups, evidence, withheld records, classification
coverage and input digests. `met` requires evaluated eligible evidence and complete applicable
coverage. `breached` means an established failure exceeds the allowance; `incomplete` means
missing qualification/coverage prevents attainment; `unevaluated` means no applicable evaluated
units. None of these statuses describes a product's unmeasured capability fulfillment.

Closed reports retain the exact catalogue, register and observation inputs. Corrections append
with later knowledge time. Any intentional historical correction is a separately labelled report
with its own input digests, preserving the original. No automatic source change, policy update
or ledger replay overwrites a closed report.
