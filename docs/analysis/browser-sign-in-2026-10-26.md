# Browser sign in timeout on 26 October 2026

> **Dated record.** It describes what was observed or decided on its date, not current behavior.
> The [product contract](../sla/product-contract.md) and [platform SLA](../sla/product-sla.md) govern current behavior.

The staging browser gate failed while testing rejection of an incorrect password. It waited 145 seconds for a sign-in response and never reached authenticated Observe. The retained evidence establishes the failed stage and a diagnostic gap; it does **not** establish why the request produced no matching browser response or prove an SDA regression. Staging restored the previous accepted image.

This analysis covers [release run 40342933241, job 121642151106](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/40342933241/job/121642151106), platform commit `a005eae3258f6e218f15905b790323b894c0cf69`, following [checks run 40342373207](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/40342373207). Times below are UTC; subtract four hours for America/New_York on this date.

## Request under test

The browser loaded `/circuit/login`, filled the release acceptance identifier, appended `-wrong` to its password, and clicked the normal sign-in button. The intended request, reconstructed from the code, was:

```http
POST https://sidefx-staging-fyfhb9gubneqbpaz.eastus2-01.azurewebsites.net/api/circuit/v1/session
Content-Type: application/json
Origin: https://sidefx-staging-fyfhb9gubneqbpaz.eastus2-01.azurewebsites.net

{"identifier":"<private acceptance identifier>","password":"<private acceptance password>-wrong"}
```

The expected result was HTTP **401**, JSON disposition **AUTHENTICATION_REJECTED**, and no `__Host-sfx-session` cookie. If received by the platform, this route forwards the credentials to the identity host's `POST /auth/v1/login`, which executes `authenticate-ide-user`. That forwarding was not captured for the failed attempt.

Sources at the failed commit: [browser test](https://github.com/BPMSoftwareSolutions/sfx-platform/blob/a005eae3258f6e218f15905b790323b894c0cf69/tools/live-circuit/verify-browser-session.mjs), [login form submission](https://github.com/BPMSoftwareSolutions/sfx-platform/blob/a005eae3258f6e218f15905b790323b894c0cf69/live-circuit/circuit/login.js), and [identity transport](https://github.com/BPMSoftwareSolutions/sfx-platform/blob/a005eae3258f6e218f15905b790323b894c0cf69/live-circuit/circuit/identity-session.mjs). The JSON above is **not a captured request body**; credentials are intentionally excluded.

The later Observe request targeted `request-capability-from-objective-v3` with the objective: “Get Broadcom's current market price using resolve-equity-market-price-evidence with equity ticker symbol AVGO and market region US.” The same envelope was first used for the anonymous-admission denial check, which passed. Its authenticated execution was never reached. The exact envelope is retained in [observe-request.json](browser-sign-in-2026-10-26/observe-request.json).

## Evidence and chronology

| UTC time | Observation | Evidence |
| --- | --- | --- |
| 14:54:22.527 | The preceding smoke sign-in POST returned 200; the HTTP log records 4,665 ms. | [Resource-scoped Azure HTTP query and result](browser-sign-in-2026-10-26/azure-http.json) |
| 14:57:13.984–14:57:20.341 | The login page and its JavaScript/module dependencies returned 200. | Same Azure query |
| 14:57:20.425 | The browser test entered “Waiting for wrong-password sign-in response.” Its only completed check was anonymous Observe rejection. | [progress.json](browser-sign-in-2026-10-26/progress.json) |
| About 14:59:45 | `page.waitForResponse` expired after 145,000 ms; classification remained `unclassified`. | [failed.json](browser-sign-in-2026-10-26/failed.json), [gate record](browser-sign-in-2026-10-26/browser-gate.json), linked job log |
| 15:01:17.009 | Rollback restored `composite-2e644af1826d-40103554097-1`. | [rollback.json](browser-sign-in-2026-10-26/rollback.json) |

The Azure query is scoped to the `sidefx/staging` resource and covers 14:54–15:03. It returned **no completed sign-in POST record during the failed attempt**. This is absence from the retained HTTP logs, not proof that the browser never emitted a request. The old browser artifact has no request-start, request-failed, or retained page-error record to distinguish a missing submission, browser transport failure, or another interruption. `browser/run.json` is absent because Observe did not execute.

## Reproduction and comparison

A focused probe against the **restored release**, using installed Edge and the private release fixture, observed a valid form, a POST, and HTTP 401 with `AUTHENTICATION_REJECTED`. The POST-to-response interval was **3,611 ms**. The [probe record](browser-sign-in-2026-10-26/restored-release-probe.json) contains relative timings and the actual release ID. The [probe source](browser-sign-in-2026-10-26/probe-login.mjs) reads credentials privately and records no values. This reproduction does not qualify the rejected candidate or reproduce its GitHub Chromium/network environment.

The preceding [failed release 40198483560](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/40198483560) passed both sign-in checks and failed later with `ESTATE_FRESH_RUN_MISSING: rendered parent/child call required`. Its [failure record](browser-sign-in-2026-10-26/previous-release-failed.json) establishes a separate failure. It is not evidence that the sign-in timeout repeats.

The [platform diff](https://github.com/BPMSoftwareSolutions/sfx-platform/compare/2e644af1826d895e0b4e6252b6d72b2837b87c35...a005eae3258f6e218f15905b790323b894c0cf69) from the last accepted commit `2e644af1826d895e0b4e6252b6d72b2837b87c35` to the failed commit changed `README.md` and `deploy/staging/sda-sources.json`. The login page, identity source pins, and browser test were unchanged. This narrows the changed inputs but does not rule out runtime or dependency failures.

## Diagnostic correction and remaining investigation

[PR 41](https://github.com/BPMSoftwareSolutions/sfx-platform/pull/41), code commit `8000e482352f8da0d9153909fd6bc771b57e2886`, observes the exact POST and distinguishes a request not sent, explicit network failure, page error, and response timeout. It retains credential-free authentication progress and redacted page errors. The existing 145-second identity response allowance, expected statuses, cookie assertions, and required rollback remain. It adds no retries.

Six controlled browser cases passed against the actual login page and a synthetic HTTP service: 401, 503, dropped connection, missing submission, stalled response, and script error. Twelve existing command/release-policy tests passed locally. The [CI candidate browser job](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/40347949276/job/121659851268) and [offline gates](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/40347949276/job/121659850757) passed for that code commit.

**Root cause remains open.** The correction closes a known diagnostic gap; it is not a proven repair of the original underlying failure. A future candidate run must pass the real gate. If it fails, correlate its new authentication record and redacted page errors with Azure HTTP logs before assigning the cause to the browser, transport, identity service, or SDA.

## Evidence custody

The accompanying [manifest](browser-sign-in-2026-10-26/manifest.json) identifies the GitHub artifacts, Azure query, local probe, and SHA-256 of each retained file. The selected files are stored under `docs/` so the analysis does not depend on ignored local artifacts or GitHub retention. They contain no acceptance credentials, cookies, authorization headers, or request-body secrets. Original source artifacts remain linked to their runs; the manifest records which files were copied versus generated.

## Follow-up: reproducible verification

The original investigation did not run a matching local SDA/API/identity stack.
The restored-release sign-in probe and the browser failure controls must not be
represented as that reproduction. The [shared verifier](../live-circuit-verification.md)
now lets the same live assertions run locally and through the CI Azure adapter.
For comparison, first reproduce with this incident's pinned inputs, then change
to a newly accepted SDA pin. This refactoring does not retroactively establish
the root cause of run 40342933241.
