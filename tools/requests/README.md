# Retained requests through the installed CLI

This operator tool replaces disposable submission loops. It prepares immutable input and request
identities, invokes the existing installed `sfx-api` command, and preserves every attempt. Capability
names, namespaces and JSON input are supplied as data. It contains no OV3 routing, artifact-write
contract, acceptance decision, retry workflow or fulfillment test.

## Prepare and inspect without sending

Create a specification using the published input contract of the requested capability:

```json
{
  "schema": "sidefx.request-batch.v1",
  "endpoint": "https://your-published-api.example",
  "principalId": "the-signed-in-principal-id",
  "requests": [
    {
      "id": "request-1",
      "capability": "the-declared-capability-id",
      "namespace": "the-declared-namespace",
      "input": { "contractId": "the-published-input-contract", "payload": {} }
    }
  ]
}
```

```powershell
node tools/requests/requests.mjs prepare --file batch.json --store C:/temp/my-request-batch
node tools/requests/requests.mjs inspect --store C:/temp/my-request-batch
node tools/requests/requests.mjs run --store C:/temp/my-request-batch
```

`prepare` requires a new directory; its parent must exist. It copies each JSON input, generates one
idempotency key per request, and writes the manifest last. `inspect` validates local digests only.
Neither command invokes the CLI or connects to an API. The example is a placeholder specification,
not a runnable capability declaration. `namespace` is optional; `input` may be any valid JSON value.
For an already-submitted request, include its existing `runId` in that request's specification.
The first operation then reads that run, without a fresh admission. This is an operator-supplied
association to retained input; the tool does not claim to independently prove that old run's input.
Preserve the original admission evidence alongside the old store. Historical scratch stores are
not edited or automatically migrated.

`run` processes the independent requests in manifest order, once each per invocation. Before each
operation it uses the installed CLI's `whoami` read to verify the explicit endpoint and principal,
then passes `--auth user` and that endpoint to the operation. Sign in through the existing CLI;
credentials are never copied into this store. Do not switch accounts while a batch is running.
Server authentication remains authoritative; the local identity check does not grant authority.

Windows uses the installed `sfx-api.ps1` found on PATH, without `cmd.exe` or shell command composition.
Other platforms use the installed `sfx-api` executable. `--cli <path>` can select an installed `.mjs`
entry or, on Windows, a `.ps1` launcher. Requests travel on stdin, preserving large JSON and Unicode
without command-line payload limits. This does not override API limits or the CLI's user-auth policy.
The wrapper supplies stdin from a private temporary file so the CLI's synchronous read also works
on Unix, where a nonblocking pipe can return `EAGAIN`. The file is removed when the child exits;
after a machine/process crash, an abandoned `sfx-request-stdin-*` temporary directory may remain.

## Identity, attempts and resumption

The immutable `sidefx.retained-request-batch.v1` manifest binds every request to its capability,
optional namespace, endpoint, principal, input filename and SHA-256 input digest. Its `requestDigest`
uses canonical JSON hashing from `tools/slo/catalogue.mjs`. The manifest also binds the generated
idempotency keys and creation timestamp with `manifestDigest`. Input digesting uses the exact retained
UTF-8 bytes; no interpretation of the capability's input contract takes place here.

Changed retained input, manifest, target or history is rejected. For a changed objective or target,
prepare a new store with a new key; keep the old one as evidence. Original specification files can be
archived separately; execution uses the retained input copies, not a mutable source file. Input bytes
are validated and held for that invocation, so later source edits cannot change what is transmitted.

Each attempt creates a new `attempts/<request-id>/<attempt-id>/` directory containing:

| File | Meaning |
| --- | --- |
| `started.json` | Request digest, admission key, timestamp and operation (`submit` or `read-run`). |
| `admission.json` | Run ID bound to the request digest, retained as soon as the installed CLI reports it. |
| `stdout.json` | Unchanged CLI output, requested with its existing `--events` evidence envelope. May be empty or incomplete after interruption. |
| `stderr.txt` | Unchanged CLI diagnostics. |
| `result.json` | Client exit code, signal/error, operation, run ID and finish timestamp. Absent if the runner process died before recording it. |

A known run ID always selects `sfx-api run <id>` on subsequent invocations. It does not submit the
request again or restart a failed workflow. Failed remote work, follow-up decisions and intent
fulfillment remain with the estate. Client exit zero is recorded as `clientExitCode: 0`, never as
fulfilled, accepted or delivered. Opaque output remains available for the owning workflow to assess.
The tool continues through independent requests even if a client operation fails; dependencies
between requests belong in an estate workflow, not this batch runner.

If an attempt may have submitted but no run ID was retained, a normal rerun fails with
`REQUEST_ADMISSION_UNCERTAIN`. Inspect its evidence first. An explicit `run --replay-uncertain`
reuses the same key and input. API idempotency remains subject to the published host's retention
scope: this tool does not promise exactly-once execution across host restarts or expired keys.
It never generates a replacement key for an existing request to get around uncertainty.

The default wait is 630 seconds per CLI operation; `--timeout <seconds>` changes it. A client timeout
or interruption does not cancel the remote run. The tool has no scheduler or automatic repair loop.
Run ID capture follows the CLI's documented `[sfx-api] Run ...` diagnostic; a missing or changed
diagnostic is treated as uncertainty, not permission to submit another request.

A `runner.lock` containing host and PID prevents concurrent writers. It is removed on ordinary
completion and failure. After a process or machine crash, verify that recorded runner has stopped
before removing that lock and rerunning. Partial/corrupt metadata fails explicitly; preserve it for
inspection. No automatic lock stealing or historical-evidence rewriting is performed.

Stores contain private request and response data. Keep them outside source control under the
operator's existing filesystem permissions. Digests detect accidental changes; they are not signatures
or an estate authority. No accepted-change or SLO ledger records are manufactured by this tool.

## Source material

Use the [Git source exporter](../../docs/sla/git-comparison-receipt.md#export-pinned-source-bytes)
when source bytes must be handed to the estate. Its receipt identifies exact bytes and their commit.
The estate supplies the artifact-write contract, validates its returned artifact receipt and decides
the follow-up. A fully prepared declared request is opaque input to this runner; the runner does not
hardcode artifact contracts, principal IDs, source lists or instructions derived from filenames.
