# sfx-platform agent notes

The SideFX Live Circuit Platform. The Next.js website this repository carried was removed under
the revamp's P5 (2026-10-07); see [`docs/live-circuit-platform-revamp.md`](docs/live-circuit-platform-revamp.md)
for the platform's shape and [`docs/automatic-staging-deployment.md`](docs/automatic-staging-deployment.md)
for releases.

- The Explorer and circuit host are dependency-free ES modules under `live-circuit/`. There is
  no build step: verification scripts (`verify-*.mjs`) run with plain `node` and are the tests.
- The frontend image builds, passes a static HTTP smoke and publishes independently
  through `.github/workflows/frontend.yml`. Frontend releases must not trigger legacy
  API deployments. See [frontend release and cutover](docs/frontend-release.md).
- While the legacy composite slot serves clients, `.github/workflows/staging-checks.yml`
  qualifies the host/browser and pinned identity/SDA builds, then calls reusable
  `.github/workflows/staging.yml` and independent post-release qualification in the same
  Actions run. The release lock covers deployment, all eight critical acceptance gates,
  and acceptance or rollback. Failed critical gates still roll back. Local and CI live
  verification share `tools/live-circuit/acceptance.mjs`; see
  `docs/live-circuit-verification.md` for the private-stdin local command.
- Desktop installers promote independently through `.github/workflows/desktop-release.yml`.
  Native qualification and signing remain mandatory, but desktop failures cannot block or
  roll back the critical release. The web host reads the independently promoted catalogue;
  never reset its latest downloads to the historical checked-in bootstrap catalogue.
- Windows client checks and post-release Windows login qualification have
  separate workflows and no staging release lock. Keep all noncritical job and artifact
  dependencies out of critical qualification and finalization.
- Keep reads whose cost follows estate size out of the release transaction. Release gates prove
  reader routes on the small `readFixture` in `deploy/staging/config.json`, not on the Observe
  capability.
- SDA's green CI is the kernel acceptance boundary. Successful native conformance on SDA `main`
  automatically pins that commit in `deploy/staging/sda-sources.json` and starts the staging
  pipeline for the kernel and matching SDA API. See `tools/sda-promotion/` and the release doc
  for the handoff and recovery. Platform checks cover artifact custody and deployment integration,
  not SDA reconformance; routine SDA updates need no manual pin or release dispatch.
- Runtime target selection is platform-owned deployment, not an SDA API resolver. The admissible
  language set is the three conforming kernels: C#, Node and Python. SDA installs one kernel
  language per publish; the platform must package and start all three target-specific kernel
  boots/APIs and route each invocation by its declared target, or expose per-target endpoints.
  Do not derive the supported language set from the current estate rows, do not add a
  capability-to-target map to `services/sda-api`, and do not ask a C# kernel to load a node or
  Python provider. A missing target kernel is a host configuration failure; any C#-only
  deployment is a gap, not evidence that Python or Node is out of scope. See the accepted X14 evidence in
  [`docs/cross-repository-open-items.md`](docs/cross-repository-open-items.md).
- SDA behaviour changes only by request to `scenario-driven-architecture`; capability meaning
  only through `sfx-embody` migration pairs; identity schema only through `sfx-dal` migrations
  and DAL regeneration.
- Explorer's product direction is the [semantic agent IDE](docs/semantic-agent-ide-direction.md):
  estate-defined programs, shared semantic objects for humans and agents, hosted UI providers
  and a thin platform consumer. That document separates implemented reads from the remaining IDE work.
- Web and desktop share a client-owned Explorer layout. Mount panes and controls before
  reading workspace data. An API response can populate a pane or report a read failure.
  It cannot select, create, move or remove a pane.
- Standalone workspace views consume published reads and subscriptions. Opening,
  refreshing or selecting a view must not admit capability runs, launch reader
  jobs or poll for those jobs. Request missing data from `sfx-api` or the estate
  owner and show its availability in the mounted pane.
- Website-era documents under `docs/` are historical records, marked as such; do not treat them
  as current behavior.
- Durable implementation skills live in the [implementation skill index](docs/implementation-skills/README.md).
  For Estate or flight UI work, read the applicable skill and the live-app inspection workflow.
  Keep skill Markdown and required contracts under `docs/`; ignored `artifacts/` are optional
  visual references, not the sole implementation authority. Repository skill source does not
  establish estate registration or a pinned skill revision.
