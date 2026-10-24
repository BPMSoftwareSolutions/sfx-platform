# sfx-platform agent notes

The SideFX Live Circuit Platform. The Next.js website this repository carried was removed under
the revamp's P5 (2026-10-07); see [`docs/live-circuit-platform-revamp.md`](docs/live-circuit-platform-revamp.md)
for the platform's shape and [`docs/automatic-staging-deployment.md`](docs/automatic-staging-deployment.md)
for releases.

- The Explorer and circuit host are dependency-free ES modules under `live-circuit/`. There is
  no build step: verification scripts (`verify-*.mjs`) run with plain `node` and are the tests.
- Staging deploys automatically on watched paths (`live-circuit/**`, `deploy/sda-kernel/**`,
  `deploy/staging/**`, `tools/live-circuit/**`, `tools/sfx-api/**`, `desktop/**`, `infra/azure.json`,
  `infra/authorize-staging-release.ps1`, and the staging/desktop workflows). `.github/workflows/staging-checks.yml`
  runs the offline gates (`deploy/staging/offline-checks.mjs`), candidate browser qualification,
  Windows client tests and pinned identity/SDA builds outside the staging lock; its success on
  `main` starts the release transaction in `.github/workflows/staging.yml`, which holds the lock
  through acceptance or rollback. Keep acceptance evidence real: a failed required gate rolls the
  slot back. A gate needs a demonstrated failure signal and explicit ordering, never a sleep.
- Main releases automatically publish native-qualified desktop packages when desktop inputs
  change. The release carries their verified catalogue into the image; never hand-pin the
  latest download to the historical bootstrap catalogue or publish unqualified installers.
- Keep reads whose cost follows estate size out of the release transaction. Release gates prove
  reader routes on the small `readFixture` in `deploy/staging/config.json`, not on the Observe
  capability.
- SDA's green CI is the kernel acceptance boundary. Successful native conformance on SDA `main`
  automatically pins that commit in `deploy/staging/sda-sources.json` and starts the staging
  pipeline for the kernel and matching SDA API. See `tools/sda-promotion/` and the release doc
  for the handoff and recovery. Platform checks cover artifact custody and deployment integration,
  not SDA reconformance; routine SDA updates need no manual pin or release dispatch.
- SDA behaviour changes only by request to `scenario-driven-architecture`; capability meaning
  only through `sfx-embody` migration pairs; identity schema only through `sfx-dal` migrations
  and DAL regeneration.
- Explorer's product direction is the [semantic agent IDE](docs/semantic-agent-ide-direction.md):
  estate-defined programs, shared semantic objects for humans and agents, hosted UI providers
  and a thin platform consumer. That document separates implemented reads from the remaining IDE work.
- Website-era documents under `docs/` are historical records, marked as such; do not treat them
  as current behavior.
- Durable implementation skills live in the [implementation skill index](docs/implementation-skills/README.md).
  For Estate or flight UI work, read the applicable skill and the live-app inspection workflow.
  Keep skill Markdown and required contracts under `docs/`; ignored `artifacts/` are optional
  visual references, not the sole implementation authority. Repository skill source does not
  establish estate registration or a pinned skill revision.
