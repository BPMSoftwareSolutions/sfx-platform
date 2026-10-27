# sfx-api

The wrapper also supplies `sfx login`, `sfx whoami`, `sfx logout` and
`sfx capability author`. See [CLI login client](../../docs/cli-login-client.md)
for source, secure session storage, installation, live verification and
remaining Azure/authorization work. Other local `sfx capability` commands still
use the existing local launcher.

`sfx capability author --dsl <file.dsl>` (or `--dsl-text <text>`, `--mcp`)
submits the DSL source as the governed `capability-from-dsl` declared change,
prints `[sfx-api] Run <runId>` to stderr and the unchanged change receipt to
stdout, and reads back with `sfx-api run <runId>`. Refusals arrive as the
receipt's named code (for example `DSL_PROVIDER_UNKNOWN`); re-authoring an
unchanged source reports `UNCHANGED`/`EXISTING` rows and retains the source in
`capability_dsl_source`.

`sfx-api enroll --endpoint <HTTPS origin> --username <identifier> --json`
enrolls through the real observed circuit using hidden password confirmation and
the operator's existing machine API credential. See
[IDE enrollment](../../deploy/sda-kernel/identity-enrollment.md).

Command-line access to the SDA Run API. The installed client submits a capability
invocation, prints its run ID to stderr, waits for the remote result and prints
its JSON to stdout. Attributed user runs retain their evidence in sfx-platform.

See [sfx-api wrapper architecture](../../docs/sfx-api-wrapper-architecture.md)
for topology, responsibilities, installation, authentication, trace handling,
failure recovery and verified behavior.

```powershell
sfx-api capability observe request-capability-from-objective-v3 --input "What is Broadcom's current market price?" --json
```

Runtime delivery is selected by the staging host from the declared provider profiles.
Use the same endpoint for invocation and `sfx-api run <id> --json --events`.
For explicit target diagnostics, `--target csharp|node|python` and known
`/targets/<target>` endpoint URLs reuse that workspace's existing login.
The host exposes each run's target and release manifest at
`/v1/runs/<id>/delivery`; it never infers a language from a capability name.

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

Interactive login and enrollment retain their terminal and hidden password
prompt. Their small argument envelope remains compatible with existing
installations; capability payloads no longer use it. Authentication,
idempotency, remote routing and API request limits are unchanged. A pipe removes
the launcher's environment-variable ceiling, not all memory or server limits.

Regression coverage in `input.test.mjs` sends a large JSON payload through the
actual installed launchers to a loopback HTTP fixture and compares its digest
and parsed content. This is transport verification, not an estate invocation,
flight approval or change to plan contents.
