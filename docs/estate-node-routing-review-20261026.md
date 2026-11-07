# Estate report review: deployed Node works, normal client selection is incomplete

> **Dated record.** It describes what was observed or decided on its date, not current behavior.
> The [product contract](sla/product-contract.md) and [platform SLA](sla/product-sla.md) govern current behavior.

Reviewed 2026-10-26 against accepted release `composite-aa24b3b6e867-40406245924-1`
and platform source `aa24b3b6e8676a6b26521cdf1f0b017b8e2f0aaf`.
The report supplied by the user comes from `sfx-embody`.
This review does not approve or execute plan 332 and changes no estate rows.

## Findings

1. **The estate's default-route failure is reproducible.** The installed machine
   profile and selected user session both name the unqualified staging origin.
   `live-circuit/circuit/kernel-targets.mjs:6` defaults that route to C#.
   A fresh signed-in semver invocation failed with
   `PROVIDER_LANGUAGE_UNAVAILABLE: 'npm-semver' is declared for 'node', not 'csharp'.`
2. **Node is deployed and works through the public staging API.** Two fresh calls
   through `/targets/node`, with the same user's existing bearer, completed with
   SATISFIED and NOT_SATISFIED. Each included 35 events, no gaps, and completed
   `npm-semver` testimony. These diagnostic calls used the CLI's `execute`
   function with an explicitly supplied endpoint; they do not prove normal CLI
   configuration works.
3. **The ordinary CLI integration is incomplete.**
   `tools/sfx-api/sfx-api.mjs:101-113` uses the full execution endpoint to read
   the login session. Supplying the Node endpoint with the existing origin login
   produces `LOGIN_REQUIRED`. `session-store.mjs:91-99` scopes credentials by
   that full endpoint. There is no target option. Merely advising the consumer
   to change `--endpoint` is therefore not a working signed-in client fix.
4. **The acceptance calls were remote, not CI-local kernel executions.**
   `deploy/staging/accept.mjs:29-32` passes the configured staging origin to the
   four-call verifier. `tools/live-circuit/verify-kernel-targets.mjs:22-27`
   calls that origin's target endpoints with a machine bearer, bypassing normal
   CLI configuration. Its assertions prove deployment/profile/dependency
   integration, but did not exercise the signed-in client's target selection.
   The [accepted receipt](evidence/three-kernel-accepted-40406245924.json) remains
   valid for that narrower boundary.

## Fresh live evidence

Public origin:
`https://sidefx-staging-fyfhb9gubneqbpaz.eastus2-01.azurewebsites.net`.

Health returned HTTP 200, ready, the accepted release above, and all three
kernels. All calls below used the same existing signed-in user. No token is
included in this record.

| Route | Run | Observed result |
| --- | --- | --- |
| Default origin | `2a5260e4-5693-40db-a95e-e5f8d0c1a1f6` | Failed: Node provider sent to C# |
| `/targets/node` | `9c1b1f04-e234-4224-b6e8-c95d2fbda77a` | SATISFIED, completed npm-semver |
| `/targets/node` | `82c17c2b-792d-4904-85b6-1dad2f99f599` | NOT_SATISFIED, completed npm-semver |

The default signed-in route subsequently returned HTTP 200 for the failed
run and for the first successful Node run from stored evidence. That Node
result is therefore available through ordinary user run reads, not confined
to a diagnostic process. The second Node read also returned HTTP 200, with
`x-sfx-kernel-target: node`.

The default failure initially surfaced in the CLI as `Invalid API event page`.
An exact-run GET recovered the actual `PROVIDER_LANGUAGE_UNAVAILABLE` failure.
This is a separate error-reporting observation; its cause was not investigated
in this review.

The compact [review evidence](evidence/estate-node-routing-review-20261026.json)
records run IDs, outcomes, provider event IDs and the client configuration refusal.

## Why RUN_NOT_FOUND does not locate the execution host

The gate uses machine routes directly to separate target API processes
(`deploy/sda-kernel/gateway.mjs:195`). The accepted SDA supervisor keeps run
records in a process-local Map (`services/sda-api/src/supervisor.ts:95` at SDA
`d0e6896e986eebeaee6dde62758c5d2b3b9e6eb4`); its server returns
RUN_NOT_FOUND when that supervisor lacks a record (`server.ts:399-400`).
The release also deliberately restarted the container after the smoke calls.

A wrong-target machine lookup or a lookup after that restart can therefore
return RUN_NOT_FOUND. Machine acceptance records are retained as release
artifacts, rather than signed-in user captures. RUN_NOT_FOUND alone cannot
establish where a run executed. The precise cause of the estate's old lookups
was not reproduced because their complete request/endpoint/auth details were
not supplied.

## Remaining platform work

X14 is reopened for consumer integration; all three deployed installations
remain accepted. Carry the declared target through the platform client/host
boundary while keeping authentication scoped to the workspace origin. Exercise
the ordinary signed-in CLI path, target selection, and retained reads with a
thin live check. Do not add capability-to-target inference to SDA API, duplicate
estate entries, or cross-language loading inside a kernel.

For plan 332, the host's Node dependency manifest currently pins semver only,
and `deploy/staging/build-sda.mjs:41-43` copies only semver into the immutable
Node installation. The reviewed SDA TypeScript package manifests also contain
no validator dependency. The estate declaration alone does not install
`validator` into that closure. Its approved version/integrity must be packaged
and deployed before the later execution flight. This review does not validate
the full plan digests or grant human flight approval.

## Follow-up implementation

The user supplied the unchanged-origin installed-machine-client smoke contract.
A target flag alone does not satisfy it. The candidate now selects at the host
from live bound provider profiles, records the release kernel manifest, retains
machine runs, and reopens all smoke runs through the same origin. The complete
[red baseline](evidence/staging-node-delivery-red-20261026.json) was run before
deployment. X14 stays open until corrected staging acceptance passes.
