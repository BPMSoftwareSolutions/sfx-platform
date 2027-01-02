# Three kernel targets

> **Historical record.** This describes the composite staging host, which retired on 2026-11-01
> with its `deploy/staging` release. The platform no longer hosts a kernel, an identity host or
> an API. The [product contract](sla/product-contract.md) and [platform SLA](sla/product-sla.md) govern current behavior.

**X14 correction is awaiting staging acceptance:** the candidate routes normal
origin admissions from live selected provider profiles, records the actual target
and release kernel manifest for each run, and retains machine-run evidence.
The [red baseline](evidence/staging-node-delivery-red-20261026.json) reproduces
the consumer failure on the earlier accepted release. The earlier acceptance
below covers explicit target API execution, not origin dispatch.

All three targets are deployed in accepted staging release
`composite-aa24b3b6e867-40406245924-1` (2026-10-26).
[The final receipt](evidence/three-kernel-accepted-40406245924.json) records all
four passing live calls, completed provider testimony, and all eight release
gates. Restart durability also passed: 2,514 events, 13 graphs and output retained
unchanged, with zero new admissions.

The host packages C#, Node and Python from the same accepted SDA commit.
The set is fixed; estate rows do not determine which runtimes are deployed.
Each API process selects one declared delivery with `SDA_DELIVERY_TARGET`.
The compiled API is shared, while installed kernels and API processes are separate.

> **Calling a capability never means choosing one of these.** The endpoint bases
> and the CLI's `--target` flag below say where each kernel answered on that host
> then. From the CLI, [call the capability by name](sla/product-contract.md#calling-a-capability-needs-no-endpoint),
> with neither.

Requests and subsequent run reads use one of these endpoint bases:

| Declared target | Endpoint base |
| --- | --- |
| C# | `/targets/csharp` |
| Node | `/targets/node` |
| Python | `/targets/python` |

Append the normal SDA API path, for example `/targets/node/v1/runs`.
Use the existing authenticated user bearer or machine bearer. User requests
retain the platform's session, ownership and evidence capture checks.
The corrected origin `/v1/runs` endpoint selects a delivery from the invoked
capability's selected overlay/binding provider profiles. With no native language
restriction, C# remains the deployment default. Explicit target endpoints remain
available, but must satisfy the same declared restrictions.
An unsupported or unconfigured target returns `HOST_TARGET_NOT_CONFIGURED`.
A missing installation or failed target API prevents host readiness.

The platform reads existing `analysis.read_capability_providers`, bounded
`analysis.read_definition_body` members, and canonical native provider profiles.
No capability-name map or resolver is added to SDA API. Language selection comes
from declared profiles; no kernel loads another language. An incompatible or
missing delivery fails with a host configuration error before execution.

GET `/v1/runs/<id>/delivery` returns `sfx-run-delivery.v1`: target, kernel manifest
and artifact digests, release, admission time and provider authority references.
Admission retry keys stay on their initial target. Reads use the recorded target
through the same public origin. Machine evidence is retained as actual native API
state/events/graph/output in the host's private persistent directory; user evidence
continues through the principal-owned identity evidence service.

The CLI also accepts `--target csharp|node|python` for an explicit delivery and
reuses the workspace login for known target URLs. Normal consumer commands need
no target flag.

## Acceptance boundary

The existing smoke gate installs the standalone API CLI and makes four real
calls with the consumer machine credential. The C# control and both Node cases
use the unchanged public origin, without a target flag. Python keeps its explicit
greeting path until a capability declares an exclusive Python profile. The gate
reopens every run through the origin and checks the recorded target against this
release's kernel manifest, completed provider testimony and returned outcome.
It retains each run's actual API events and output, plus a compact receipt.
The asserted outcome is read from the target's existing output envelope:
Python returns a completed result containing the outcome; C# returns it directly.
The semver result contract is `version-range-satisfaction.v1`, with `status`
(`SATISFIED` / `NOT_SATISFIED`) and a matching `satisfied` boolean.
The initial authority failure and subsequent successful live executions are
recorded in the boundary request.

| Target | Existing declaration | Expected result |
| --- | --- | --- |
| C# | `say-hello-world`, injected semantic value graph provider | `hello-world-greeting.v1`, Hello, World! |
| Node | `version-satisfies-range`, injected `npm-semver`: 1.2.3 / ^1.0.0 | `SATISFIED` |
| Node | Same profile, 2.0.0 / ^1.0.0 | `NOT_SATISFIED` |
| Python | `say-hello-world`, injected semantic value graph provider | `hello-world-greeting.v1`, Hello, World! |

This boundary does not rerun SDA's profile-schema conformance vectors.
Missing dependencies, wrong bindings, incomplete execution evidence or a
different outcome fail acceptance. The normal rollback remains in force.

The same four-call verifier runs locally or in CI:
`node tools/live-circuit/verify-kernel-targets.mjs <fresh-evidence-directory>`.
Private stdin supplies `{"origin":"https://host","token":"..."}`; do not put the
credential in command arguments or commit it. CI acquires credentials through
its existing setup and calls this same function.

## Packaging

The SDA installers build and verify all three immutable installations outside
the release lock. Node's injected semver and validator dependencies are pinned by the platform's
npm lock. Validator 13.15.35 is packaged for plan 332; that plan is not approved
or flown by this platform change. The build copies the complete locked host
dependency closure, reuses identical SDA package bytes, and refuses conflicting files. npm command shims are disabled; both upstream builds invoke their compiler directly.
Python's dependencies are pinned in `python-requirements.txt` and
copied into the installed tree by SDA. Python 3.11 matches the Debian 12 host ABI.
The runtime carries the Microsoft SQL ODBC driver required by the Python
kernel's existing SQL boundary, using Microsoft's
[Debian installation instructions](https://learn.microsoft.com/en-us/sql/connect/odbc/linux-mac/installing-the-microsoft-odbc-driver-for-sql-server?view=sql-server-ver16).

The host supplies Python's Linux vault locator and its declared locator binding
through a separate boot file. Its installed default currently names the Windows
locator. The native Python credential realization still owns key release;
no credentials are embedded in the boot configuration or kernel package.

The release inventories file bytes, modes and contained relative links.
After relocation, the image verifies the inventory and starts each installed
carrier's help command (C# also uses SDA's installed verifier), before deployment.
These are artifact and host integration checks, not kernel reconformance.
