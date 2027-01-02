# SideFX API clients

This directory contains platform clients of the independently hosted
[sfx-api service](https://github.com/BPMSoftwareSolutions/sfx-api).
The installed command is named `sfx-api`; its source lives here with the client
modules shared by the desktop and browser gateway.

| Files | Responsibility |
| --- | --- |
| `sfx-api.mjs`, `install*`, `windows-launcher.ps1` | Installed CLI, arguments and launcher installation |
| `auth.mjs`, `session-store.*`, `credential.ps1`, `login-input/` | Client sign-in, hidden password input and OS-protected session storage |
| `workspace.mjs` | Adapt browser and desktop views to published API reads and streams |
| `hosted-acceptance.mjs`, `hosted-validators.cjs`, `strict-json.mjs` | Verify authenticated discovery, retained receipt bytes and delivery proofs for hosted profiles v5 and v6 |
| `run-response.mjs` | Read API run responses and decode retained trace chunks |
| `*.test.mjs`, `client-sources.json` | Client transport tests and the pinned password-input helper |

The API host (sfx-api) owns the HTTP API endpoints, authentication decisions,
admission, transport, published reads and streams, kernel delivery and API
release. The runtime kernel executes admitted runs. Runs and evidence belong to
the identity database. The estate declares how they are written, through
`register-run-evidence`, `append-api-run-trace` and `complete-run-evidence`.
These clients submit explicit user actions and consume published responses.

The wrapper also supplies `sfx login`, `sfx whoami`, `sfx logout` and
`sfx capability author`. See [CLI login client](../../docs/cli-login-client.md)
for secure session storage and verification. Other local `sfx capability` commands still
use the existing local launcher.

`sfx capability author --dsl <file.dsl>` (or `--dsl-text <text>`, `--mcp`)
submits the DSL source as the governed `capability-from-dsl` declared change,
prints `[sfx-api] Run <runId>` to stderr and the unchanged change receipt to
stdout, and reads back with `sfx-api run <runId>`. Refusals arrive as the
receipt's named code (for example `DSL_PROVIDER_UNKNOWN`); re-authoring an
unchanged source reports `UNCHANGED`/`EXISTING` rows and retains the source in
`capability_dsl_source`.

Run `sfx-api login` once. It asks for a username and a hidden password, never a URL.
Run `sfx-api whoami --json` to check your session. Then call a capability by name with
`sfx-api capability observe <capability-id>`.
[That call needs no endpoint](../../docs/sla/product-contract.md#calling-a-capability-needs-no-endpoint).

The CLI uses the address saved with your session, then the installed profile's, then its
built-in default (`stagedApi` in `sfx-api.mjs`). `--endpoint` and `SFX_API_ENDPOINT` override
it for deployment and tests only. They are never a fix for a failing capability. Each address
has its own session, so naming another one can answer `LOGIN_REQUIRED` while you are signed in.

#### The copy in this repository picks another address

Use the installed `sfx-api`. Checked on 2 January 2027, with a person signed in:

| Client | Address it used | Result |
| --- | --- | --- |
| Installed `sfx-api`, built 22 October | The one `sfx login` saved | Signed in |
| `clients/api/sfx-api.mjs`, from this repository | `stagedApi`, in place of the saved one | No session there, so `LOGIN_REQUIRED` |
| The same, with the saved address in `SFX_API_ENDPOINT` | None | `WORKSPACE_RETIRED` |

Two things in the copy cause this:

- `configuredEndpoint` lists the saved address as `retiredHost`.
- The copy calls `/sfx/v1/*`. The saved address answers 404 to those routes. It serves `/auth/v1/*` and `/v1/runs`,
  which the installed build calls. Removing the `retiredHost` check alone won't repair the copy.

Until that is repaired:

- Never answer either message by asking for a sign-in.
- Never run `login` or `logout` with the copy. Both share the installed CLI's saved address and change it to
  `stagedApi`, even when the sign-in is cancelled. The installed CLI then reports `LOGIN_REQUIRED` too.
- Never install the copy over the installed build.

The desktop signs in differently. Its sheet asks for the workspace's URL as well. See
[desktop sign-in](../../docs/desktop-sign-in.md).

Submissions, including declaration writers, use `POST /sfx/v1/runs` with an idempotency key.
An active run is followed by SSE. Completed state, output and trace are read by the same run ID.
The API owns delivery to the declared kernel. Explicit target selection and enrollment are
unavailable until the API publishes them.

## Large inputs and stdin

Large inputs can stay in one invocation. Both Windows installers now send
execution arguments to Node in a UTF-8 stdin envelope, rather than base64 in
`SFX_API_ARGV_B64`. Large inline PowerShell variables preserve quotes, Unicode
and line breaks. No temporary payload file is created by the launcher.

```powershell
$json | sfx-api capability observe <capability-id> --input - --input-type json --json
sfx-api capability observe <capability-id> --input $json --input-type json --json
sfx-api capability observe <capability-id> --input '@input.json' --json
```

`--input -` reads UTF-8 from stdin; `--input-type json` rejects invalid JSON
before authentication or submission. Without an explicit input type, the
existing JSON-or-text detection applies. Use `Get-Content -Raw -Encoding UTF8`
when piping a file so PowerShell does not split its text into lines.

When invoking the `.cmd` launcher from cmd or launching via
`powershell.exe -File`, use the single argument `--input=-`:
`sfx-api capability observe <capability-id> --input=- --input-type json --json < input.json`.
Windows PowerShell's native host handles a standalone `-` specially.
Operating-system limits still apply to arguments passed into a new shell
process; stdin and file input avoid those as well.

Interactive login retains its terminal and hidden password prompt. Its small
argument envelope remains compatible with existing installations; capability
payloads no longer use it. Authentication,
idempotency, remote routing and API request limits are unchanged. A pipe removes
the launcher's environment-variable ceiling, not all memory or server limits.

Regression coverage in `input.test.mjs` sends a large JSON payload through the
actual installed launchers to a loopback HTTP fixture and compares its digest
and parsed content. This is transport verification, not an estate invocation,
flight approval or change to plan contents.
