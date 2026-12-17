# Live circuit tools

Frontend and desktop use the separately deployed [SideFX API](https://github.com/BPMSoftwareSolutions/sfx-api).
Use the [staging Explorer](https://sidefx-web-staging.azurewebsites.net/circuit/explorer) to observe a real run.
The platform release and signed-in smoke are described in [frontend release](../../docs/frontend-release.md).

`verify-downloads-public.mjs` verifies the independently promoted catalogue and installer custody.
Client fixtures qualify rendering and interactions locally. They do not serve or deploy the API.

The [run circuit verification](../../docs/run-circuit-performance/verification-2026-12-10.md)
covers four read-only tools. `replay-run-circuits.mjs` times cold and repeat drawings from retained
files or API reads. `compare-circuit-reads.mjs` compares fresh answers under their source identities.
`circuit-fields.mjs` checks smaller projections against retained documents.
`check-circuit-redraw.mjs` checks unchanged and changed drawings in Chromium.

`parity-record.mjs web [origin]|desktop` is the parity check's one observation helper. It opens Explorer, a run's
experience, Maintenance's Ontology review, the API catalogue, the coding agent, SideFX Foundry and Run analysis in each app. The web app is the deployed one, or
this checkout's web image served by its own gateway at a local origin (`https://localhost:<port>`, under the
gateway's own certificate), which the recording names with the commit. It records each page signed in with the saved
`sfx login` session, with the palette open, and signed out in a second window with no session. It reads the shell's
`data-pp-*` marks back as the navigation's facts, writes them to `docs/app-parity/observed/<client>.json` under the
shell's observed contract, and exits 1 when a cell does not hold. `live-circuit/circuit/shell-parity.test.mjs` holds
both recordings to the navigation: 502 cells, 7 pages × 2 apps. It reads only, and admits no run. The frontend image build
(`deploy/frontend/build.sh`) and the desktop's offline verify run that test, so a shell change that moves a cell fails
the build until both apps are recorded again ([the record](../../docs/app-parity/README.md)).
