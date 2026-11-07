# Browser acceptance failure: 2026-10-27

> **Dated record.** It describes what was observed or decided on its date, not current behavior.
> The [product contract](sla/product-contract.md) and [platform SLA](sla/product-sla.md) govern current behavior.

The [release job](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/40544177764/job/122331612666) failed at commit 2d4a1ec4c7d1566b591f4a0a66e2d5383ffc2c43. This review distinguishes the observed failure, demonstrated defects and missing evidence.

## Observed sequence

- Deployment contract reads passed (61 reads and three provider inspections). The reader trace/metrics gate passed.
- Wrong-password refusal and valid browser sign-in passed. The issued session and browser cookie had the configured 86,400-second lifetime.
- Observe admitted run 0481bc6f-d445-4d59-a128-986c9dda882c. Its retained observer capture contains one run-start and 160 observations, from 17:01:48.800Z through 17:01:56.712Z. It contains no run-end for that run. This proves admission and activity, not a terminal outcome.
- At 17:02:28.497Z the test's injected animation-frame sampler threw while reading a missing element. At 17:02:28.664Z the completion predicate threw on the login page because #observe-status was absent.
- failed.json reports stage "Waiting for live Observe completion" and classification "unclassified". The two recorded page errors have injected evaluate/predicate stacks; they are errors in acceptance instrumentation, not proof of application JavaScript failure.
- rollback.json confirms restoration at 17:03:38.976Z to composite-93110bd613b2-40422949628-1, digest sha256:ac889f7c133f1dd8d389302b5554995aca562077d2f05720b12b2dc802791eed. The finalizer deliberately exits nonzero after a rejected release; its red job is not evidence that rollback failed.

Evidence is retained in the [staging-release artifact](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/40544177764/artifacts/12752139393) (browser/failed.json, progress.json, authentication.json, capture.sse, estate-samples.json) and [staging-final artifact](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/40544177764/artifacts/12753366529) (rollback.json and gate ledger).

## Demonstrated defects

1. tools/live-circuit/verify-browser-session.mjs reads DOM elements without checking that Explorer remains mounted. A navigation clears those elements and makes the test itself throw. Its frame sampler has the same assumption.
2. The test waits for rendered status text before reading and retaining the authoritative run and output. A UI/session failure therefore prevents collecting the admitted run's terminal evidence. The live event stream is retained, but run.json is absent.
3. live-circuit/circuit/session-guard.js treats every non-OK HTTP response as an ended session, clears main and redirects. An HTTP 503 and a network exception follow different paths: 503 redirects, while a thrown network error schedules a status recheck. Executing the unchanged module in an isolated VM with synthetic responses reproduces this distinction; it does not reconstruct the incident's actual HTTP response.
4. Authentication diagnostics cover login submission, but the later session-check responses and navigation trigger were not retained. Consequently the initial cause of this redirect is unresolved: session expiry/revocation, identity unavailability and another HTTP failure cannot be distinguished from this artifact.

## Correction boundary

Keep execution acceptance anchored in the admitted run's observed circuit events and retained terminal output. Observe browser/session behavior for that same run as a separate assertion; a redirect or lost session must remain a failure with its own evidence, not disappear behind a null dereference. Retain bounded status/disposition/navigation evidence without cookies, bearer values or private inputs. Stop DOM sampling when its document/view disappears. Distinguish an explicitly ended session from unavailable identity validation, while keeping server authorization authoritative. Cover navigation and unavailable-session responses with focused failure injections. Do not add sleeps, widen deadlines or replay an invocation to make this green.

## Independent desktop result

The simultaneous [desktop promotion](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/40544177796/job/122335746630) used the corrected five-installer scope. Its first public AppImage HEAD returned 503 after 100,170 ms. The new diagnostics identified the exact request, and ownership-checked catalogue rollback completed at 16:58:42.563Z. That is a real delivery failure caught by the revised gate, not the previous thirty-minute historical-download timeout. The available evidence does not establish a common root cause with the browser redirect.

## Acceptance correction: 2026-10-28

The [shared verification contract](live-circuit-verification.md#evidence-and-environment-boundaries)
now separates execution, delivery, UI/session and retention assertions across the
browser, Estate objective, installed CLI/kernel and restart gates. Exact-run
collection starts on browser admission and survives navigation. External
acceptance uses the CLI's run ID rather than whichever run the shared browser
feed most recently selected. Failures retain boundary records and exact-run
evidence before cleanup; failed required checks still reject and roll back.

HTTP failure controls cover missing terminal testimony, identity/cursor gaps,
unavailable evidence, unrelated/delayed delivery, command failure and partial
retention. Real-browser controls reproduce session end, a 503 response and DOM
teardown with the unchanged product session guard, then complete the synthetic
run and verify its evidence survived. These controls qualify the verifier. They
do not establish which response caused the original redirect or qualify a new
deployed SDA execution.
