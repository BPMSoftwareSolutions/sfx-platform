# Migrate a SQL Server database to PostgreSQL

**1 January 2027 · the estate and Project code · in progress**

[Ask Postgres](https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project&project=739afbd1-9970-53b6-2e3d-ffa96882f84e&view=assembly) ·
[postgres-database-reader](https://sidefx-web-staging.azurewebsites.net/circuit/maintenance?open=postgres-database-reader&namespace=sidefx%3Acapabilities&scenario=postgres-database-reader) ·
[Run 56285d3b](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=56285d3b-b871-509a-550c-f0c847ca74a5)

The goal is one capability that copies `sfx-identity` (SQL Server) into a PostgreSQL database, taking
only the last 30 days of run history and flight recording. This record says what is declared, what is
built, what a live run proves today, and how the finished capability is to be verified.

## What is declared in the estate

Each receipt COMMITTED on 2026-12-31 and read back independently.

| Object | Namespace | Definition digest |
| --- | --- | --- |
| `postgres-client` (DEPENDENCY) | `sidefx:dependencies` | `5cfe7df7c900a89fd6de7eaaf6719322b1c23a90b9847431888f2d364d307000` |
| `postgres-client-statement` (PROVIDER) | `sidefx:providers` | `9c32b7446ec30f61afc911ea5427ecb8e00f07b5d1369b3654d2ed7b08e2b477` |
| `sfx-postgres-statement-port.v1` (CAPABILITY) | `sidefx:platform-capabilities` | `54859e11600e6c052865b72c7feae609344e084d7d6c8939368333d962692e83` |
| `sfx-identity-postgres` (DATA_SOURCE) | `sidefx:data-sources` | `a05b8a22e98fb78812035f3351ef41bb41635b836e9f7699ac958ca02e9f9f89` |

The provider is Python over `psycopg`. It answers `{answered, rows, affected, code}`, with failure
codes `POSTGRES_NOTHING_ASKED`, `NO_STATEMENT`, `CREDENTIAL_ABSENT`, `CLIENT_NOT_REALIZED`,
`NOT_CONNECTED`, `STATEMENT_REFUSED`. The credential reference is `SFX_IDENTITY_POSTGRES`; its value
is the owner's and has never been read.

## What a live run proves today

`postgres-database-reader` is declared, bound and runs. Run
[`56285d3b`](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=56285d3b-b871-509a-550c-f0c847ca74a5)
sent `SELECT current_database() AS db, version() AS server` against `sfx-identity-postgres` and
answered [`{"answered":false,"rows":[],"affected":0,"code":"POSTGRES_CREDENTIAL_ABSENT"}`](evidence/2027-01-01/live-run-56285d3b-result.json).

![The live run on its circuit](evidence/2027-01-01/live-run-56285d3b-circuit.png)

That code is the provider's own. The run proves the Python provider executes on the kernel — observed
once, 434 ms — and it proves the kernel does **not** open a port's declared credential by itself. The
outcome reads *Unmatched or missing* because `POSTGRES_CREDENTIAL_ABSENT` answers no declared outcome.

The capability's blueprint says why: **one operation**.

![The capability as declared, with one operation](evidence/2027-01-01/estate-blueprint-one-operation.png)

It needs the chain `sfx-vault-host-read-port.v1` → `sfx-vault-reference-open-port.v1` →
`sfx-postgres-statement-port.v1`, the shape `sql-database-reader` already has. That is declared
through the admitted change kind `capability-authoring`, whose document carries
`scenarios[].operations[]` and `scenarios[].portBindings[]` as arrays of any length.

## What is built in Project code

[Ask Postgres](https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project&project=739afbd1-9970-53b6-2e3d-ffa96882f84e&view=assembly)
holds the capability's canonical feature and its compiled SEJ. Its five fixtures hold, reaching all
four outcomes.

![Five of five fixtures hold in Project code](evidence/2027-01-01/project-code-fixtures-5-of-5.png)

| File | What it is |
| --- | --- |
| [ask-postgres.feature](evidence/2027-01-01/ask-postgres.feature) | The canonical feature: 5 scenarios, 5 fixtures, `sha256:b36ad72eacf384898109a397719be98a130d5c0e14098bdfb62afcd6f0447689` |
| [ask-postgres.sej.json](evidence/2027-01-01/ask-postgres.sej.json) | Its compiled circuit: steps `asked → ran → answer`, outcomes `ANSWERED`, `REFUSED`, `NOT_RUN`, `UNAVAILABLE` |
| [plan-postgres-migration.feature](evidence/2027-01-01/plan-postgres-migration.feature) | The planner's feature: 9 scenarios, 11 fixtures, checked locally only |

Both files were read back out of the running app, not from a local copy.

A project cannot itself drive an estate port. Sending the request from the project's Live preview
answers in the app's own words: *"sfx-postgres-statement-port.v1 is an estate port, and a port runs
only inside a published capability. Publish this circuit, then send it the request."*

## How the finished capability is verified

1. **Every outcome is reached by a fixture.** Each capability's canonical feature carries a fixture
   per declared outcome, and every fixture holds in Project code. A fixture is a real kernel
   execution with only its data mocked; a refusal is never a pass.
2. **A live run ends in a declared outcome.** The capability runs against the real databases and its
   run is read on its own circuit in Run analysis, terminating in a declared outcome — never
   *Unmatched or missing* — with the provider observed.
3. **The row counts agree.** For every migrated table, the count in the source within the 30-day
   window equals the count in the target, read by `sql-database-reader` and
   `postgres-database-reader` respectively and compared.
4. **Running it twice changes nothing.** A second run over the same window leaves the same row
   counts, so a resumed migration cannot double-copy.
5. **The window holds.** Tables carrying run history and flight recording hold no row older than 30
   days; every other table is copied whole.
6. **No credential is disclosed.** No run's request, answer or evidence holds a connection string.

`SELECT current_database()` on the first successful live run settles whether the data source's
declared `database: "neondb"` is right; the declaration is revised if it disagrees.

## What is still open

1. Declare `postgres-database-reader` with its vault chain through `capability-authoring`.
2. Declare `plan-postgres-migration`, which is checked locally but not in the estate.
3. Build `migrate-database-to-postgres`: create tables, copy row pages resumably, add foreign keys,
   verify — run history and flight recording limited to 30 days.
