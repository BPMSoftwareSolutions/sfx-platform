# Frontend image and API cutover

The staging web app serves the browser assets and same-origin gateway from a single frontend image.
The gateway exchanges the login with `sfx-api-test`, keeps its bearer in a Secure HttpOnly
host cookie, and forwards authorized workspace reads and runs through the same client adapter
as desktop. Live events stream through as they arrive. Desktop downloads still have their
own publisher. The old staging hostname remains available for existing API clients.

The frontend workflow builds and HTTP-tests the image, publishes its digest to ACR on main,
and deploys just that digest when the staging environment variable `SFX_BROWSER_APP` is set.
It verifies the revision and protected-page redirect and restores the previous digest on failure.
Run the same build with `bash deploy/frontend/build.sh sfx-frontend:local`. The gateway's
cookie, stream and read-back tests also run directly with `node --test deploy/frontend/*.test.mjs`.
Desktop signing and installer promotion retain their own release path. Edits
to the web route inventory, verification scripts or publication-only workflow
do not trigger native signing. Changes to the shared Explorer still do.

## Hosted browser acceptance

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
The browser entry is the dedicated staging web hostname. Bookmarks to the older composite
hostname still reach that deployment.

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

## When clients can switch

Desktop and user CLI can select the standalone test origin today. To change
their shared default, the API owner publishes three pieces of consumer evidence.

- Signed-in inspection returns the requested workspace data without admitting reader runs. An authorized cross-run subscription sees an independently admitted run. [Workspace reads and stream](https://github.com/BPMSoftwareSolutions/sfx-api/issues/2).
- Declared invocations reach their target and the delivery record identifies the release kernel. [Target delivery](https://github.com/BPMSoftwareSolutions/sfx-api/issues/3).
- A completed run remains readable by ID with its final state, output and trace after a failed completion write. [Durable completion](https://github.com/BPMSoftwareSolutions/sfx-api/issues/4).

At 8:58 p.m. Eastern on October 31 the signed-in scope and cross-run stream
reads returned 404, Node delivery read-back returned 501, and the two known
incomplete captures still had no output. The completed control remained readable.
The recheck admitted no capabilities.

Platform then runs one signed-in smoke through the actual client and changes
its default. The browser gateway owns the same-origin session,
authorization for protected pages, and same-origin JSON checks on cookie-carried
writes. Machine callers move when their credential and evidence contract is
qualified. The legacy host can retire after those callers have moved.
[API comparison and browser session contract](https://github.com/BPMSoftwareSolutions/sfx-api/blob/9f99817e9277a1692be38b16065f38b0ebf84f89/docs/legacy-api-comparison-2026-10-31.md).
