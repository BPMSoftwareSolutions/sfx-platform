# Browser acceptance failure: 40367073439

> **Dated record.** It describes what was observed or decided on its date, not current behavior.
> The [product contract](sla/product-contract.md) and [platform SLA](sla/product-sla.md) govern current behavior.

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

## Initial reproduction attempts and limits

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

The initial teardown check looked only at Explorer's static HTML and a fixture
that projected slots directly into a div. It missed the declared provider's
`ui-explorer-region/assets/middle.html`, which supplies a `<main>`. The follow-up
below supersedes that initial conclusion.

## Confirmed session-expiry defect

At 2026-10-26 18:17:33 UTC a real staging identity session was revoked, then the
page's normal focus check detected the ended session. The production DOM
contained `main.region-middle`. The session guard cleared it before redirecting.
With only the replacement document delayed by 500 ms, the retiring page emitted:

```text
TypeError: Cannot read properties of null (reading 'setAttribute')
    at render (.../circuit/circuit-runtime.js:298:20)
    at .../circuit/circuit-runtime.js:389:86
```

The second frame is the queued render callback. That render dereferenced
`#view-paged` after the session guard removed it. Further reconnects repeated the
exception while navigation was pending. No capability invocation was fabricated
or required for this reproduction. The browser was local Edge against live
staging, with only navigation timing controlled; this is distinct from CI
acceptance. The original artifact has no stack, so it cannot establish the
original occurrence's exact source or time, but this demonstrates a matching
product defect on the deployed UI.

The renderer now checks its own mounted canvas before rendering or scheduling.
When that canvas is detached it cancels the queued frame and replay clock,
closes the observer stream, and disconnects its resize observer. It does not
suppress errors while the canvas is mounted. The session guard still clears
private content and redirects; server authorization and rollback are unchanged.

The existing nested browser verifier now mounts the pinned provider's actual
middle-region candidate through the region runtime. Its session-expiry case
uses the real session guard with a refused fixture session. Mutation delivery
forces a render after clearing and before navigation commits, without a sleep.
It checks private content removal, redirect, and zero page exceptions. This
case failed with the exact null/setAttribute exception before the fix and
passed afterward, alongside the existing nested-circuit interaction checks.
Local red/green evidence is retained under
`artifacts/failure-40367073439/expiry-before` and `expiry-after`; the live
reproduction's redacted stacks are in `live-expiry/result.json`. These ignored
artifacts supplement this recorded analysis; pinned Linux CI and deployed
acceptance remain separate verification steps.

## Diagnostic correction

The live verifier now retains a bounded error record with occurrence time,
phase, page path, name, message and stack. All fields use the existing credential
redaction before persistence. The total error count remains authoritative, so
truncating diagnostics cannot hide a failure. The final assertion has its own
phase name instead of borrowing the last successful check's name.

The existing browser submission failure controls exercise this with a real page
exception and verify phase/path/stack retention and password redaction. The
zero-error requirement and rollback are unchanged. The diagnostic correction
landed in PR #43 before the live reproduction above identified the matching
renderer defect. The original browser-environment optimization completed its
restore successfully; there is no evidence that its startup caused this error.
