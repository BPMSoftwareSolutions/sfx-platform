# Provider and project reads requested from sfx-api

These are proposed HTTP contracts for [sfx-api #2](https://github.com/BPMSoftwareSolutions/sfx-api/issues/2).
The signed-in session supplies the caller. Opening a pane performs a GET and creates zero
capability runs. The API owner can choose different paths while preserving these inputs,
results and refusals.

## Inspect the provider selected in a circuit

`GET /sfx/v1/circuits/{capabilityId}/provider-inspection` takes `namespaceId`,
`detailId` and `expectedSnapshotDigest` from the selected scene. Supply `scenarioId`
when a scenario is selected. When omitted, use the same root selection as the scene read.
If a caller supplies `providerId`, treat it as an assertion about that selection.

The backend resolves the provider bound to the detail **in that circuit snapshot**,
then returns its inspection at the bound definition digest. A 200 answer contains
`contractId: "provider-inspection.v1"`, `status: "READ"`, the resolved capability,
namespace, scenario and detail IDs, `snapshotDigest`, `providerId`, `definitionDigest`,
`reader`, `readAt`, `identityResultSet` and the existing `resultSets` with their names,
columns and rows. The renderer consumes the published sets directly.

Return 401 for a missing session, 403 for a denied read (or the service's non-disclosing
404), 404 for a missing selection, 422 for a non-provider detail or mismatched asserted
provider, and 409 for a changed snapshot or provider definition. Include a named error
code. Acceptance opens a real provider detail, repeats with a stale digest and checks
that the refusal supplies no inspection data.

## Open the desktop project tracker

`GET /sfx/v1/projects/snapshot` returns one authorized read. The initial view uses
the existing `read-project-tracker` selection with tasks included and limit 100. An
optional `projectId` scopes the selection for a subsequent review. The proposed
`project-workspace-snapshot.v1` response contains:

| Member | Content consumed by the desktop |
| --- | --- |
| `document` | Unmodified `project-tracker-result.v1`, status `READ` or `NO_MATCH`, raw project/task rows and source summary counts. |
| `coverage` | Whether the requested scope is complete, including truncation and missing task coverage. A partial read supports inspection only. |
| `catalog` | The authorized capability identities used to resolve project/task references. |
| `authority` | The admitted project-tracking change kind, writer/adapter identity, definition PK, content digest, schema and transaction scope from authoring state, or an explicit unavailable reason. Missing writer authority still permits inspection. |
| `source` | Reader identity, selected scope, UTC read time and a read receipt/revision when the owner supplies one. No run ID is required for a GET. |

The desktop computes its view and content digest and keeps its review handle scoped to
the verified session. A content digest alone does not establish an atomic write guard.
Apply the same session/authorization refusals as above. Return `NO_MATCH` with empty
arrays for an authorized empty tracker and a named service error if the read failed.
Acceptance checks real rows and their task associations, a partial/empty result and
the ability to inspect when authoring is unavailable. Explicit project writes have
their own authorization and evidence.

Until the operations are declared, the clients report `PROVIDER_SELECTION_READ_NOT_DECLARED`
and `PROJECT_READ_NOT_DECLARED`.
