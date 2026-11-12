# Request: reliable vault storage and simple credential management

Date: 2026-10-22. Status: **locator repair accepted by SDA CI; staging deployment
rejected and rolled back because an existing capability-details read times out**.
Owners: `scenario-driven-architecture` for vault mechanics, `sfx-embody` for
credential capabilities and authoring, `sfx-platform` for client presentation
and release integration. This is the platform's request to those owners.

## Required user experience

Adding or replacing a credential is an ordinary management operation. The owner
supplies its name and value once. The service selects the installed vault,
writes it and verifies it through the same resolver that consumers use.
Routine management never requires Kudu, Azure CLI, filesystem paths, key-record
inspection, a separate deployment or a flight to edit a storage allowlist.

A capability declares its credential use once: reference, destination/header,
and the existing capability/endpoint/effect authority. Authoring produces the
matching binding and injection declarations together. Storage and authorization
to use a credential remain distinct: storing a value does not grant every
capability access to it.

The client should offer `credential set`, `credential list`, `credential status`
and `credential remove`, through declared API capabilities. These are proposed
commands, **not installed commands**. `set` accepts a hidden prompt or private
stdin so ordinary secrets need not appear in shell history. Replacing a value
uses the same operation. `status <name> --capability <id>` explains readiness
without executing the consumer's external effect or returning plaintext.

For this incident, the existing `store-credential` command must remain compatible.
An operator must not have to learn the new surface to receive the correctness fix.

## Evidence gathered through the existing API

The user's original receipt was independently read back. A fresh consumer call
still fails. No live vault bytes, keys or Kudu endpoints were read or modified.

| Evidence | Retained run | Result |
| --- | --- | --- |
| Original store | `3658a476-f2de-49d4-a06d-582c2d5b824e` | `CREDENTIAL_STORED`, `SFX_WEB_USER_AGENT`, 2026-10-22T21:26:59.1769211+00:00 |
| Store port selection | `4072548c-0bb7-417f-a280-3da0628a2f55` | READ, 1 matching port, `sda-credential-vault-port.v1` |
| Consumer port selections | `c9154814-c205-411f-bf50-7a379879f5eb` | READ, 6 matching ports |
| Store definition | `51d6edaa-eec5-419d-81c3-e12c6ced04cb` | READ, 1 row; definition digest `5e48b05cba08245fbb4bfebebe5cba756cf49f327e8a9aa66c7f3c0afb28af2a` |
| Consumer binding definition | `db76ebdc-5bf3-4d20-9734-125a5488d214` | READ, 1 row; definition digest `d145fbcac31987a2e6d105d54484c60d2ec75bbf942a27ce41f7b41f1dc526d7` |
| Consumer DSL | `959f8202-3d37-42cc-a97f-03cf5a648565` | READ, 2 retained sources; includes credential and exchange rules |
| Fresh scrape of `https://example.com` | `176523dc-4854-4660-b85e-ef7c907f4628` | `NOT_SCRAPED`, `rejected-credential`, stage `credential-binding`, binding `CREDENTIAL_NOT_AVAILABLE`, detail `vault credential reference is not available` |
| MCP catalog | `33f73ca9-0ddf-49d4-ab64-2740d049c4f9` | READ, 154 tooling rows; no vault/credential management entry. This does not establish absence of non-MCP capabilities. |
| Project tracker | `42190039-eb39-43e5-9fed-76ba845398eb` | READ, 23 projects / 311 tasks; no dedicated credential-management project identified |

The definitions agree on `%LOCALAPPDATA%\sfx\vault`. The store allows
`SFX_WEB_USER_AGENT`; the consumer declares `source: vault`, its capability,
endpoint digest, effect scope and `web-user-agent.v1` / `User-Agent` rule.
The problem persists after those declarations were applied.

Public staging health during investigation identifies
`composite-5a56784e96e9-39816845566-1`, boot
`a6827f80-469e-4a0c-9a2c-44e5acade9ac`, C# kernel digest
`sha256:b6fa0de987460e91271a05a17e2dbbb61bda8753c086492760105a4a37e712cd`.
The checked-out platform source pins SDA
`c5f204b57d5b0d2b3b9019403bdd223fc5b27558`. Public health alone does not prove
the deployed source SHA.

## Reproduced kernel defect

The C# graph effect path and the consumer apply callback resolve locators
differently:

1. `KernelInstaller.Assemble` declares `credentialVaultLocatorBindings`, mapping
   the portable/legacy Windows locator to the selected host's vault locator.
2. `InvocationBoot` applies that mapping in `effectContext.ApplyVaultCredential`.
3. `MechanicRegistry.CreateEffectDispatcher` dispatches a store's original
   configuration to `CredentialStore.InvokeSecretVault`.
4. `CredentialStore.VaultStoreLocator` reads the string but does not apply the
   host mapping. `VaultFilePath` expands environment references and permits a
   still-unresolved reference to become a path. On Linux this can create a
   directory named after the literal Windows locator.
5. The separate `DeclaredOperationCarrier` has a mapping step, but that does
   not cover the graph effect dispatch in step 3.

`CredentialRealization.ReleaseKeyHandle` can create a key record for a new
locator. Consequently a successful write can establish a different vault while
the consumer continues to use the existing host vault.

An isolated C# reproduction used the real registry effect dispatcher and vault
implementation, two temporary paths representing a declared locator and its
host mapping, and an injected random test key. It returned:

```json
{
  "storeDisposition": "CREDENTIAL_STORED",
  "consumerBefore": "CREDENTIAL_NOT_AVAILABLE",
  "consumerDetail": "vault credential reference is not available",
  "declaredPathWritten": true,
  "hostPathWrittenBeforeCorrection": false,
  "resolvedStoreDisposition": "CREDENTIAL_STORED",
  "consumerAfterResolvedStore": "BOUND",
  "declaredConfigurationUnchanged": true
}
```

This reproduces the failure and a successful control **without modifying
kernel source**. The source used was SDA `e87aa86df95cd543e9a1334037cabf1a335caf46`;
`CredentialStore.cs`, `CredentialRealization.cs` and `MechanicRegistry.cs` have
no diff against the platform's pinned `c5f204b`. This is evidence of the code
defect, not a claim that staging's orphan file was inspected. The durable
[reproducer](credential-vault-repro/Program.cs) and
[project](credential-vault-repro/Repro.csproj) preserve the experiment.

Run with an SDA source checkout explicitly selected for investigation:

```powershell
dotnet run --project docs/credential-vault-repro/Repro.csproj --property:SdaSourceRoot=C:/lab/repos/scenario-driven-architecture -- C:/lab/repos/scenario-driven-architecture
```

The reproducer is diagnostic source, not a platform runtime dependency or an
additional SDA release-conformance gate. It expects the defect to be present;
after the repair it must be replaced by SDA's positive regression tests.

The old runbook also overstates what the generic error proves. External binding
catches an apply exception and reports the same unavailable message. Missing
entries, key-version differences, invalid ciphertext and an apply failure are
not distinguished. A non-sealed message alone does not prove the exact vault
or key was successfully read.

## SDA request: shared resolution and useful non-secret evidence

First repair the existing mechanic `sda-credential-vault-port.v1`; do not wait
for a new management UI. Make the declared-to-host locator mapping reach every
vault entry point, before both key release and file access. Preserve canonical
declared configuration and graph digests. The key and ciphertext must use the
same resolved identity. Cover direct graph effects, nested capabilities, the
declared carrier, boot credentials and the external-binding callback.

Required target work:

| Target | Required review/change |
| --- | --- |
| C# | Carry the boot's locator bindings to the actual vault effect boundary; store and apply share one resolver. Remove the dispatch asymmetry reproduced above. |
| Node | Existing `vaultStoreLocator(configuration, effectContext)` reads `vaultLocatorBindings`; prove both graph entry paths receive that context and retain the behavior. |
| Python | Its vault store reads raw `storeLocator` / `vaultLocator`, and the effect context currently lacks the Node mapping field. Bring the same resolver contract through its invocation and effect paths. |

An unresolved environment reference is an invalid locator, not a new vault
directory. This enforces the existing documented resolution behavior. An
ordinary management read must not create a key or vault while trying to report
status. Do not auto-discover or merge unrelated vaults to conceal a mismatch.

Next extend declared vault authority with non-secret inventory, reference
readiness, and removal operations. Select and version their schemas and registry
entries in SDA, with C#/Node/Python implementations and conformance. Preserve
existing receipt contracts or introduce explicit successor versions where a
closed schema requires it. Expose a stable vault identity, key version,
reference presence, verification state and a precise reason; normal clients
should not need physical paths or ciphertext. Never return key material,
plaintext, credential-derived hashes or opaque binding contents.

Status must distinguish a missing reference, unresolved locator, sealed vault,
key/version mismatch, invalid entry, unauthorized use and an internal apply
failure. Preserve the reason through external credential binding instead of
reducing every case to the same sentence. Verification uses the consumer's
resolution and authorization path without sending its HTTP request.

## Estate request: remove repeated manual declarations

Create/update the tracking work through the estate's current workflow. Author
the management capabilities and contract changes through the normal declared
pipeline and migration pairs. Runtime filesystem access remains in SDA.

The authenticated credential owner can add/replace/remove a reference through
the management capability. Adding a name must not require editing the static
`allowedReferenceNames` on the store port. Represent that management authority
as estate data, distinct from a consumer's use authority; do not replace the
current list with an unconditional wildcard in platform code.

Capability authoring accepts one credential-use declaration and produces the
matching reference policy, injection rule and exchange wiring together. The
user supplies the meaningful reference and destination; the system derives
matching IDs/digests from the selected declarations. Rotation changes the value,
not those bindings. Inventory identifies affected consumers before removal.
Using a literal public User-Agent could avoid a vault in this particular
capability, but it would not repair the credential-management failure and is
not this request's proposed workaround.

The sfx-embody workflow currently requires a human-approved flight and a human
trigger, or an explicit instruction to the frontier agent to take the wheel.
This request is not a flight approval or authorization to impersonate that act.

## Platform integration and acceptance

After SDA CI accepts the repair commit, advance only the intended source pin
and use the ordinary staging checks/release transaction. No host symlink,
environment-variable substitution, direct Kudu edit or platform vault reader
should bypass the owning mechanic. Keep estate-sized scans outside that release
transaction; the existing small reader fixtures remain its gate inputs.

Acceptance requires all of the following, not just a store receipt:

1. SDA regression tests show stored credentials resolve through the graph
   effect dispatcher and nested execution on the selected host path. Include
   absent environment references, canonical graph invariance and key/file
   identity agreement. Establish parity in C#, Node and Python with the normal
   SDA CI boundary.
2. Re-store this known value once **after the correction is deployed**; the
   fresh `scrape-web-page` run reports `credentialBinding.disposition = BOUND`
   and reaches the HTTP exchange. Record the run IDs. This does not require
   exporting or merging an old vault. Leave any orphan intact until explicit
   reconciliation; never overwrite the current vault from a bootstrap archive.
3. As the authenticated owner, add a new reference, inspect its status, use it
   from its declared consumer, rotate it and remove it through the API. No
   separate allowlist edit, Kudu login or deployment occurs for these actions.
4. Inventory/status reads do not mutate storage. Unauthorized consumers remain
   unauthorized. Readiness distinguishes storage success from missing consumer
   authorization and preserves actionable failure reasons.
5. Non-disclosure tests scan command output, retained run input/output, events,
   graph cells and logs for a test sentinel. The private input path must not
   leak its plaintext into retained observability.
6. A confirmed process restart preserves the new reference and its usability.
   Preserve the documented single-instance storage scope until a separate
   coordinated-writer design is implemented and accepted.

## Deployment attempt, 2026-10-22

SDA repair `cbd75d567f39ea04a8e7a2f5d24c6712fdf5c76a` was pushed to `main` and
passed [SDA CI](https://github.com/BPMSoftwareSolutions/scenario-driven-architecture/actions/runs/39866467203).
Platform commit `7e76e6a2d429ae3aeef0a6fb5a371e026720d256` pins that accepted
source and passed [the qualifying checks](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/39866849116).

[Staging release 39867183804](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/39867183804)
was not accepted. Attempt 1 failed acquiring an Azure token before any image
was bound. Attempt 2 built and bound the candidate, then failed the required
smoke gate: the `authenticate-ide-user` capability-details read returned HTTP
502 / `CIRCUIT_READ_TIMEOUT` after 90,267 ms. All other smoke records passed.
The normal finish job restored the previous exact image at
2026-10-22T23:07:56.474Z.

An independent authenticated, uncached read on the restored old release also
returned HTTP 502 / `CIRCUIT_READ_TIMEOUT` after 90,499 ms. The old release was
unchanged across that read: `composite-5a56784e96e9-39816845566-1`, boot
`25402ac8-7e0f-49ff-bddf-8e05f653b086`. This demonstrates that the release blocker
also exists without the new vault repair; it does not establish the underlying
reader's root cause. Retained diagnostic run
`23d1a0a2-3da4-49f5-b22f-d2423c9c6bfb` invokes `read-capability-details` for the
same fixture through the public API.
Its 180-second client wait expired without a result; that timeout does not
cancel the remote read or prove its eventual outcome.

The fixed kernel is **not live**. The credential has not been re-stored, and the
post-deployment consumer test remains pending. No release gate was skipped or
weakened. The broader inventory, status, removal and authoring requests above
remain separate work.
