# Three kernel targets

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

Requests and subsequent run reads use one of these endpoint bases:

| Declared target | Endpoint base |
| --- | --- |
| C# | `/targets/csharp` |
| Node | `/targets/node` |
| Python | `/targets/python` |

Append the normal SDA API path, for example `/targets/node/v1/runs`.
Use the existing authenticated user bearer or machine bearer. User requests
retain the platform's session, ownership and evidence capture checks.
The original unqualified `/v1/runs` endpoint remains the C# endpoint.
An unsupported or unconfigured target returns `HOST_TARGET_NOT_CONFIGURED`.
A missing installation or failed target API prevents host readiness.

This is explicit endpoint selection by the caller that holds the declared target.
There is no capability-to-target resolver in SDA API, no inference from a
capability name, and no cross-language loading inside a kernel.

## Acceptance boundary

The existing smoke gate makes four real calls. It checks the selected API
delivery, completed provider testimony and the returned contract/outcome.
It retains each run's actual API events and output, plus a compact receipt.
The asserted outcome is read from the target's existing output envelope:
Python returns a completed result containing the outcome; C# returns it directly.
The semver result contract is `version-range-satisfaction.v1`, with `status`
(`SATISFIED` / `NOT_SATISFIED`) and a matching `satisfied` boolean.
The initial authority failure and subsequent successful live executions are
recorded in the [boundary request](request-sda-node-provider-authority-collision.md).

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
the release lock. Node's injected semver dependency is pinned by the platform's
npm lock. npm command shims are disabled; both upstream builds invoke their compiler directly.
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
