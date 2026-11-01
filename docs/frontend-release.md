# Frontend image and API cutover

**Frontend image** builds a static NGINX image from the browser asset inventory.
One runner builds it and smoke-tests its HTTP responses. On `main` that runner
pushes the tested image to `bpmaiengineacr.azurecr.io/sidefx/sfx-frontend:<git-sha>`
and records its digest. A pull request only builds and tests. To run the same
check locally with Docker, run `bash deploy/frontend/build.sh sfx-frontend:local`.

The image is an asset origin for a same-origin gateway. The gateway must
authorize protected pages, enforce session and write policy, and route API,
event and download requests to their owners. Publishing the image does not
bind a public hostname or change the shared slot. Until a gateway serves this
image, the hosted browser continues to serve the assets in its legacy image.
Desktop signing and installer promotion retain their own release path. Edits
to the web route inventory, verification scripts or publication-only workflow
do not trigger native signing. Changes to the shared Explorer still do.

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
its default. Browser cutover additionally requires a same-origin session,
authorization for protected pages, and enforced same-origin JSON cookie
writes. Machine callers move when their credential and evidence contract is
qualified. The legacy host can retire after those callers have moved.
[API comparison and browser session contract](https://github.com/BPMSoftwareSolutions/sfx-api/blob/9f99817e9277a1692be38b16065f38b0ebf84f89/docs/legacy-api-comparison-2026-10-31.md).
