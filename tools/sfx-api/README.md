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
