# Frontend image and API cutover

The staging web app serves the browser assets and same-origin gateway from a single frontend image.
The gateway exchanges the login with the API host, keeps its bearer in a Secure HttpOnly
host cookie, and forwards authorized workspace reads and runs through the same client adapter
as desktop. The API address is a deployment setting of the gateway,
[never a caller's choice](sla/product-contract.md#calling-a-capability-needs-no-endpoint).
Live events stream through as they arrive. Desktop downloads still have their own publisher.
The frontend workflow builds and HTTP-tests the image, publishes its digest to ACR on main,
and deploys just that digest when the staging environment variable `SFX_BROWSER_APP` is set.
It verifies the revision and protected-page redirect and restores the previous digest on failure.
Run the same build with `bash deploy/frontend/build.sh sfx-frontend:local`. The gateway's
cookie, stream and read-back tests also run directly with `node --test deploy/frontend/*.test.mjs`.
Desktop signing and installer promotion retain their own release path. Edits
to the web route inventory, verification scripts or publication-only workflow
do not trigger native signing. Changes to the shared Explorer still do.

Observer investigations can use an existing operational run, such as an OV3 run,
to verify that Explorer displays the same run ID and captured receipts. The
release workflow uses a loopback fixture for gateway transport checks and does
not require a live demo invocation.

## Historical hosted browser cutover receipt

[Staging Explorer](https://sidefx-web-staging.azurewebsites.net/circuit/explorer) serves revision
`cf10f27e` at cutover. A clean Edge session followed the protected-page redirect, signed in and
opened `say-hello-world` without admitting a run. One click on Observe admitted run
`0436b4cb-8312-fa2d-090e-cafe6026238e` on November 1, 2026 UTC. The gateway image digest was
`sha256:deaf7d7445f4e962524390286f8e895aa9dc1b19099bf35f5b1bca2c9b8d2b0f`.
[Image publication](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/41269936877)

| Browser observation | Result |
| --- | --- |
| Login | HTTP 200. The JSON contained only disposition, authenticated, expiry, principal ID and session ID. JavaScript could not read the Secure, HttpOnly, host-only cookie. |
| Observe | HTTP 202. Edge read 27 events in three stream reads. First event at 03:40:12.362 UTC, terminal frame at 03:40:12.738 UTC. The API had emitted `run.exited` at 03:40:10.401 UTC. This run did not measure delivery during execution. |
| Read-back under the admitted ID | HTTP 200, `completed`, exit 0. Explorer displayed `hello-world-greeting.v1` with `Hello, World!`. |
| Logout | HTTP 200, `REVOKED`. The API rejected the former cookie with 401 and Explorer redirected the signed-out browser to login. |

Explorer also requested the optional `/api/circuit/v1/home` projection and received 501.
The browser entry is the dedicated staging web hostname. Use this hostname for browser bookmarks.

## Why the previous release ran

On October 31, merging PR #72 matched the legacy parent's `live-circuit/**`,
`tools/live-circuit/**` and workflow-file push filters. It built the pinned SDA
and identity artifacts and deployed the legacy composite. The release job took
13m34s, including 6m40s to package, build, lock, bind and verify the image. The
legacy browser smoke failed and the finalizer recorded restoration of the
previous digest. [Release job](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/41255363376/job/124697800177).

Replaying that push's 58 changed paths against the separated workflows selects
12 browser inputs and zero automatic legacy deploy inputs. The frontend PR check
ran in 24 seconds, including 12 seconds for the image build and HTTP smoke.
[Frontend check](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/41259809129).

At source `5e04d74` the checked-in legacy runtime accounted for 5,629 physical
lines in 33 files, including comments, blanks and shared modules. The count
starts at `initialize.sh`, `gateway.mjs`, `api.mjs`, `frontdoor.mjs`,
`otel-supervisor.mjs`, `grafana-live.mjs` and `observe-server.mjs` and follows
their checked-in relative JS imports, translating the image's
`estate/demo/circuit` path to `live-circuit/circuit`. External kernel, SDA API
and identity binaries are excluded. Adding script sources and Dockerfiles
under `deploy/sda-kernel/`, `deploy/staging/` and `tools/live-circuit/`, counting
each file once, gives 15,720 lines in 144 files. That broader scope includes
packaging, development tools, fixtures and tests.

## Cutover on November 1, 2026

> **Dated record.** It says what ran where on that day. No caller chooses between these addresses:
> [calling a capability needs no endpoint](sla/product-contract.md#calling-a-capability-needs-no-endpoint). On 2 January 2027 the legacy slot
> still answers, and [the installed CLI is signed in to it](../clients/api/README.md#the-copy-in-this-repository-picks-another-address).

The legacy staging slot was stopped. The standalone API became the desktop and user CLI default.
The frontend serves its own same-origin session and workspace views. The shared client adapter sends
supported requests to the published API. A missing server operation is an explicit refusal.

The installed Windows CLI used its signed-in writer profile to invoke
`model-remove-port-provider-entries` against a unique absent ID on `sfx-api-test`. Run
`890c91f6-d6c9-966d-203b-e7c3ae8729d4` completed with a committed receipt, zero removed
entries and matching before/after digests. A separate CLI read returned 99 events and zero gaps.
The identity, kernel and API release now belong to [sfx-api](https://github.com/BPMSoftwareSolutions/sfx-api).
