# Deterministic estate-retention delivery — 40925720112

> **Dated record.** It describes what was observed or decided on its date, not current behavior.
> The [product contract](sla/product-contract.md) and [platform SLA](sla/product-sla.md) govern current behavior.

The [failed release](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/40925720112/job/123631869654)
ran platform commit `57ee92fc7885ce091ba306ff31d6743c3d619a93`.
The request was to reproduce its failure locally, use the same verification in
local work and CI, and establish retained evidence through the estate.

## What failed

Product run `17a89c3b-ff5b-4566-81f3-6fb0dc47f632` completed with 2652
events. Session, execution, delivery and UI checks passed. Retention failed:
11 observed `read-run-evidence` calls still returned `captureStatus: capturing`.

The first completion attempt, `177a1db2-a312-4172-a783-6ab6f9a558e1`,
was admitted at 18:09:14.926Z and exited at 18:09:14.935Z. Its stream contains
only admission and exit: no kernel start or provider execution. Rollback
restored `composite-19eaca6efe5c-40767996668-1` at 18:14:31.619Z.

Reconstructing that completion from the exact run/output and graph artifacts
produced **1,264,808 bytes**. Running it through the release's actual SDA API
and RunSupervisor on local Linux, with the original process delivery, returned:

```json
{"state":"failed","failure":{"code":"RUN_SPAWN_FAILED","message":"spawn E2BIG"},"cursor":2}
```

The API's process mode places the complete input JSON in one argument. Linux
refused that argument before spawning the kernel. Raising the HTTP request
limit in PR #59 fixed only the preceding boundary. The earlier parser control
deliberately stopped at admission and did not establish kernel delivery.

## Tested correction

The platform now selects SDA's existing resident stdin-envelope delivery for
C#, Node and Python when packaging their target-specific installations. No SDA
source, estate declaration, provider program or target resolver changes.
Resident delivery serializes requests within each target API using the existing SDA
queue; it replaces the former process-per-invocation scheduling. Full release
acceptance remains necessary for the complete browser/capture workload.

The public authenticated machine route now allows the same bounded 16 MiB
request as its SDA APIs. Browser/session and unauthenticated requests retain
their 1 MiB bound. A new refusal control also exposed unread oversized request
bytes stranding a later request on a reused socket; draining begins after the
request iterator releases the stream.

The fixed-size check in
[`verify-estate-evidence-delivery.mjs`](../tools/live-circuit/verify-estate-evidence-delivery.mjs)
uses exactly five observed estate capability calls:

1. Register a clearly labeled retention fixture under a validated principal/session.
2. Append its one fixture trace chunk.
3. Complete it with a fixed 2 MiB output: **2,097,691 request bytes**.
4. Read its evidence and require sealed status, full output equality and an estate material digest.
5. Read its trace chunks and require the same cursor and one retained chunk.

The fixture explicitly says it is transport material, not product execution.
The five verification capabilities are genuinely executed and their complete
observed runs, terminal states, outputs and failures are retained. Fixture
compression constructs input; it supplies no evidence-verification verdict.
No private sfx-providers route, host capture cache, host replay verifier, local
chunk decoding or locally calculated material digest determines acceptance.

The shared `createAcceptance().verify('smoke')` calls this check after its
contract reads, before browser acceptance. Both local `verify-live.mjs` and
Azure `accept.mjs` use that function. Azure supplies credentials outside it.
The browser and restart gates still verify their own real product run.
All existing critical gates and rollback remain required.

## Local evidence

The test used the failed run's downloaded `sda-publish` artifact
**12920930814**, SDA pin `a97847280ec04b33d83faf867fb12f5f8150cbaf`,
and Node **24.20.0**. C# kernel manifest:
`sha256:fa0fdc5799629d73dbc83f8fab06edd3b7795bee8f4191c381e63a86689aca78`.

The Windows build of the same pin reached the estate capability but failed on
its declared Linux vault path. That attempt was not counted as a pass.
With explicit authorization, the exact Linux artifacts ran in WSL Ubuntu
22.04 using encrypted staging bootstrap files in a private mount namespace.
The existing local vault was not replaced; the unlock secret traveled through
stdin and remained in memory. The temporary encrypted bootstrap copies were
removed after verification. This was not the full Debian release container.

The direct API round trip passed, then the **same fixture** passed again through
the real platform machine HTTP handler, the pinned API, the installed kernel,
and the estate. It did not use a fake supervisor or stop at admission.

- Fixture: `retention-fixture-ff4e2ec3-fc8c-449c-80b8-a60db411fafe`.
- Completion through the platform: `a445e6a7-338c-4ee1-9ea2-780cbe4ba0a8`.
- Evidence read: `25b266bd-c160-4e2e-9d90-abb87be9a173`.
- Trace read: `00cc8bbb-b046-4b58-a798-ab0483bbcf2f`.
- Both passes returned `traceComplete: true`, cursor 1, and material digest
  `67355c123ad6113451c07f6f822f52b1117d72f8b011589322039693aa9461b7`.
- The first five capability executions totaled 16.2 seconds.

The focused failure controls reject spawn failure despite admission, unsealed
estate state, truncated read-back, unauthorized large requests and requests
above the machine bound. Spawn failure retains its exact state and stream even
when the output endpoint returns 409. Writes are not automatically retried.

All 23 focused acceptance tests and seven affected offline gates passed:
portable-verification, evidence-transport, release-policy, release-independence,
release-commands, composite-package and run-api. The final HTTP controls also
passed under Linux with Node 24.20.0.

The local full estate round trip covers C#. The unchanged live kernel-target
smoke still exercises C#, Node semver in both outcomes, and Python through the
deployed endpoint. Packaging controls require resident stdin delivery for all
three. These local results do not claim a new staging release has passed.

## Repeating the check

Prepare the same pinned runtime and its environment-specific vault/identity
bindings, using `type: "resident"` and `--resident-envelopes` in the installed
delivery. Request/output caps must be 16 MiB. The narrow check needs no browser:

```text
<private-fixture-producer> | node tools/live-circuit/verify-estate-evidence-delivery.mjs artifacts/retention-delivery
```

Private stdin is `{origin, token, principalId, sessionId}`, with an active
validated session. The command creates one labeled fixture in the estate.
An optional existing `runId` repeats that fixture idempotently with an active
session. Keep this producer outside shell history and checked-in files.

For full parity use `verify-live.mjs all` with the same source pins and
environment setup described in [shared verification](live-circuit-verification.md).
The focused check does not replace the full browser/restart acceptance.

Bounded observed proof and source-artifact custody are retained in
[the evidence manifest](analysis/retention-delivery-2026-10-29/manifest.json).
