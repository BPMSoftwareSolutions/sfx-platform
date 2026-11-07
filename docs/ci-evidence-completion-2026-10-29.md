# Evidence completion failure — release 40918139016

> **Dated record.** It describes what was observed or decided on its date, not current behavior.
> The [product contract](sla/product-contract.md) and [platform SLA](sla/product-sla.md) govern current behavior.

The [release job](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/40918139016/job/123605163578)
tested PR #58's merge, `e02236f457c7ea6bae818e4b650a7dce6165bc28`.
Observed execution succeeded. Retention failed before the restart gate; rollback
restored `composite-19eaca6efe5c-40767996668-1` at 17:30:03.615Z.

## Observed failure

Run `81da9145-1149-4ca0-85ed-79c412b719d6` completed at
17:25:21.139Z, exit code 0, cursor 2652. The independent circuit stream retained
all 2652 events. Session, admission, execution, observer delivery and UI checks
passed. At 17:28:26 the old retention check failed on HTTP 502 from the host's
retained-run route after seven HTTP 200 reads still reporting capture in progress.

The artifact records no response body or underlying exception for that 502.
It must not be treated as evidence of a failed capability execution, and the
exact cause of the 502 is not established by the available record.

## Estate evidence is the authority

Owner-scoped calls through the public staging SDA path after rollback established:

- `read-run-evidence`, proof run `0a7ea90e-c8ef-477b-b38c-be8842e2262d`:
  READ, captureStatus=capturing, latestCursor=null, traceComplete=null.
- `read-run-trace-chunks`, proof run `8c6134df-b7b7-40f1-8256-1e4b90e27e18`:
  READ, 31 chunks, lastCursor=2652.

Thus trace append reached the terminal cursor, but completion was never sealed.
The host's current 404 after rollback does not contradict the estate's retained
chunks. No failed objective was resubmitted and no incident evidence was changed.

## Reproduced transport defect

PR #58 moves completion from the private identity route to an SDA capability
submission. The gateway sets SDA's output limit to 16 MiB but leaves its request
limit at the 1 MiB default.

Reconstructing the submission from the exact run/output and all 16 observed graph
projections produces **1,264,373 bytes**, exceeding **1,048,576 bytes**. The graph
JSON fields alone contain 1,192,665 bytes before the outer JSON escaping.

The local SDA HTTP parser rejects that body with 413 REQUEST_TOO_LARGE before
admission at the old bound. With 16 MiB it reaches admission, where the control
deliberately stops before execution. Its resulting 500 is the deliberate test
stop, not evidence of a new live error. This is transport reproduction, not kernel
conformance or estate verification.

The failed deployment's capture loop discards its exception and retries the same
completion; no admitted completion appears in the retained observer capture.
The reproducible request-size mismatch explains why this completion cannot seal.
It does not recover the missing exception behind the browser's later 502.

## Changes and validation

- Configure all three deployed SDA APIs with a 16 MiB request bound, matching
  the existing evidence material transport allowance. Public consumer request
  limits are unchanged.
- Browser/restart retention acceptance invokes `read-run-evidence` and
  `read-run-trace-chunks`, observes those capability runs, and consumes the
  estate's completion, traceComplete, cursor and materialDigest. It retains the
  proof runs even on failure. No private sfx-providers evidence route, host
  capture-status cache, local Brotli decoding or locally computed material digest
  supplies the retention verdict.
- Before/after restart compare the estate-returned snapshot. Browser replay is a
  separate UI/delivery assertion. Rollback remains required.
- Live control `7365dbbe-908f-4d70-badf-2d08d73a5500` passes through the new
  reader: complete, traceComplete=true, cursor 2652, 81 chunks and a material
  digest. The incident run remains red as capturing. These reads used restored
  staging, so they do not qualify the new deployment.
- All 19 focused acceptance tests and six affected offline gates passed:
  portable-verification, evidence-transport, release-policy,
  release-independence, release-commands and composite-package.

`trust: NOT_EVALUATED` remains an estate fact; capture completion does not claim
caller authorization or claim-trust evaluation. The previously reported caller
binding gap is separate.

Bounded evidence is retained in [the evidence manifest](analysis/evidence-completion-2026-10-29/manifest.json).
The original Actions artifacts contain the full circuit streams.
