# Three-kernel acceptance: Node provider-authority collision

**Platform acceptance complete:** accepted release
`composite-aa24b3b6e867-40406245924-1` passes C#, both Node semver outcomes and
Python through the live circuit. [Final evidence](evidence/three-kernel-accepted-40406245924.json).
The earlier attempts below remain as the record of the cause and corrections.

**Resolved in the live estate.** The estate reports Plan 331 completed removal
of the three re-declared registry profiles (writer source `2a35077`). Platform
[run 40397386849](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/40397386849)
confirms both Node invocations now complete with `npm-semver` testimony and the
expected `version-range-satisfaction.v1` outcomes. C# and Python also pass.
[Retained evidence](evidence/kernel-targets-40397386849.json) records all four runs.
That release still rolled back because the platform assertion read `disposition`
instead of the contract's `status`. The corrected verifier accepts all four real
retained records; a fresh accepted release remains required. The original cause
and request below are preserved as history, not a current SDA blocker.

The platform packaged and started C#, Node and Python from accepted SDA commit
`d0e6896e986eebeaee6dde62758c5d2b3b9e6eb4`. The four live calls in
[run 40389682851](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/40389682851)
took approximately ten seconds. The release was rejected and rollback restored
`composite-a3e164cb24f0-40378152639-1`.

[Retained evidence](evidence/kernel-targets-40389682851.json) includes the original
acceptance receipt, run IDs, output-file hashes, completed provider testimony,
the authority reproduction, and the rollback receipt. The full API events and
outputs are in that run's linked `staging-release` artifact.

## Observed boundary

| Call | Actual execution | Acceptance finding |
| --- | --- | --- |
| C# hello world | Completed with the greeting contract and injected provider testimony | Passed |
| Node semver 1.2.3 / ^1.0.0 | Failed before provider execution | `PROVIDER_AUTHORITY_DUPLICATE:sda-semantic-value-graph-provider.v1` |
| Node semver 2.0.0 / ^1.0.0 | Same rejection | Neither semver outcome has been established |
| Python hello world | Completed with the same greeting and injected provider testimony | Platform incorrectly expected C#'s direct output shape |

Python returns the declared contract under `output.result.outcome`, with
`output.result.disposition = completed`. The platform verifier now reads this
existing envelope and keeps the provider and greeting assertions. This is an
assertion correction, not a kernel change or a waiver of live acceptance.

## Node cause and ownership

The pinned Node carrier loads scheduler providers from
`kernel/semantic-authority/consumer/node-mechanic-registry.authority.v1.json`.
The execution provider then combines these with declared providers through
`languages/typescript/runtimes/node/declared-provider-operation.mjs`.

That loader rejects an identity already present in its supplied base providers.
The retained estate migration
estate database migration `declare-run-declared-graph-capability.sql` declares
three identities also present in the built-in registry:

- `sda-semantic-value-graph-provider.v1`
- `sda-declared-read-graph-provider.v1`
- `sda-platform-effect-graph-provider.v1`

Using that migration's provider records and registry identities with the accepted
loader reproduces the first exact rejection without Azure, credentials, or any
provider execution. This establishes the collision mechanism; the migration
is retained source evidence, not a fresh export of all live estate rows.
SDA's own conformance test explicitly rejects duplicate authority, so this
evidence alone does not establish that the rejection policy is a regression.

## Request to SDA

Resolve the registry/declared-provider overlap at its owning boundary while
preserving rejection of conflicting authority. If the accepted contract requires
a declaration revision, request its migration pair from `sfx-embody`.
The platform must not strip provider records, patch the installed kernel,
supply a replacement semantic provider, or add an API capability-to-target map
to get a green gate.

The completion evidence remains the same four calls: C#, Python, and the
existing Node `npm-semver` declaration producing `SATISFIED` and
`NOT_SATISFIED`, each with completed provider testimony. SDA's accepted fix can
then flow through the normal pin and deployment pipeline. X14 remains open
until that release is accepted.
