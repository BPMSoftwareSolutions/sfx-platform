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

The CLI uses `https://sfx-api-test.azurewebsites.net` on staging. Run
`sfx-api login` for the hidden prompt and `sfx-api whoami --json` to verify your endpoint.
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

Interactive login and enrollment retain their terminal and hidden password
prompt. Their small argument envelope remains compatible with existing
installations; capability payloads no longer use it. Authentication,
idempotency, remote routing and API request limits are unchanged. A pipe removes
the launcher's environment-variable ceiling, not all memory or server limits.

Regression coverage in `input.test.mjs` sends a large JSON payload through the
actual installed launchers to a loopback HTTP fixture and compares its digest
and parsed content. This is transport verification, not an estate invocation,
flight approval or change to plan contents.
