# Browser acceptance failure: 40367073439

The [release job](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/40367073439/job/121729157312)
ran source `17d9a7653ce292c886b1b19085588ac529eb5985`. Browser environment download
and startup succeeded in 23 seconds. Deployment smoke and OpenTelemetry checks
also passed. The browser gate failed on its final zero-JavaScript-errors assertion.

## Retained evidence

The [staging-release artifact](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/40367073439/artifacts/12672135998)
has ZIP SHA-256 `00c5f5cf38000905d2e2412be3febd495feee28abf7e020a567fea76d73508d0`.

- `browser/failed.json`: `Browser JavaScript errors`, `1 !== 0`; the collected
  page error is `Cannot read properties of null (reading 'setAttribute')`.
- `browser/authentication.json`: valid-password POST sent and HTTP 200 received.
- `browser/run.json`: `d6a0fa4c-6801-40dc-bf63-d44f2a250f62` completed, exit code 0.
- The completed checks include live provider/operation/outcome visibility,
  principal attribution, fresh Estate parent/child membership, the MSFT objective
  and its nested NodePlatform circuit, SQL retention, sign-out and revoked-cookie
  rejection. `browser/estate-objective/result.json` records PASS.
- The failure's stage text names the last completed sign-out check. It does not
  establish when the page error occurred: errors were collected across the entire
  session, with only their messages retained, then asserted at the end.
- [Finalization](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/40367073439/job/121735145191)
  reported `Rollback restored the previous exact image.` Its deliberate exit 1
  marks the release rejected; it does not mean rollback failed.

## Reproduction and limits

The local comparison used the same platform/UI-provider sources, installed Edge
and Playwright 1.64.0, not CI's pinned Linux Headless Shell/Playwright 1.63.0.
It therefore cannot establish browser-environment equivalence.

Selecting the original execution by its producer run ID and replaying its
unchanged records did not reproduce the null-property exception. The replay
timing check failed separately on provider painting (`RENDER_SAMPLING_SPARSE`).
The broad observer stream contains interleaved runs; the existing candidate
replay selector cannot consume that stream directly as one contiguous run.

The shared live verifier against restored release
`composite-9ce87b4262ce-40359145363-1` passed all 61 reader checks, real sign-in,
Observe and initial Estate membership. It then failed a different assertion,
`ESTATE_FRESH_RUN_MISSING: rendered parent/child call required`, during the second
Estate objective. No page exceptions were collected in that attempt. Five
focused sign-in/navigation/sign-out attempts also produced no page exception;
the sixth stopped on a login-navigation timeout. These are diagnostic attempts,
not passing acceptance or proof that the original defect is resolved.

A proposed session-guard teardown explanation was rejected: the actual Explorer
does not have the `main` node that that guard clears. No speculative UI fix or
weakened acceptance assertion is included.

## Diagnostic correction

The live verifier now retains a bounded error record with occurrence time,
phase, page path, name, message and stack. All fields use the existing credential
redaction before persistence. The total error count remains authoritative, so
truncating diagnostics cannot hide a failure. The final assertion has its own
phase name instead of borrowing the last successful check's name.

The existing browser submission failure controls exercise this with a real page
exception and verify phase/path/stack retention and password redaction. The
zero-error requirement and rollback are unchanged. The original artifact cannot
prove which source line failed or whether the browser-container change caused a
regression; a pinned CI rerun with the additional evidence is needed.
