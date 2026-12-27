# Several estate capabilities become one project

Status: dated record, 2026-12-26, subordinate to `docs/sla/`.

`convert-estate-capabilities` is an estate capability in `sidefx:capabilities`. It takes up to 25 capabilities and answers the
files of one Project code project: each one's canonical Gherkin, its SEJ and its fixtures. Every capability they call by name
comes too, with the name of the capability that calls it.

Project code uses it in New project › Estate capabilities. Search, press *Select the shown* or tick capabilities one by one,
and press Create. The project keeps the files, opens from them, and runs a capability with *Run on the kernel*.

Since 2026-12-27, New project › A run converts the same way from a run: the run's kept evidence names every capability it
reached, each one the estate lists plainly becomes a pin the converter takes, each one it does not is a named gap of the
project, and `scenarios/estate.json` records the run as the project's `origin`
([start-project.v1 start-run](../../../live-circuit/circuit/agent/frontend/data/interface/start-project.v1.feature)).

## What is here

| File | What it is |
| --- | --- |
| [convert-estate-capabilities.feature](convert-estate-capabilities.feature) | The canonical Gherkin, bound in the estate as it stands here |
| [convert-estate-capabilities.capability](convert-estate-capabilities.capability) | The capability source the estate compiled and declared |
| [convert-estate-capabilities.sql](convert-estate-capabilities.sql) | The statement in that source, laid out to be read |

The page's side is specified by [start-project.v1](../../../live-circuit/circuit/agent/frontend/data/interface/start-project.v1.feature)
and [run-page.v1](../../../live-circuit/circuit/agent/frontend/data/interface/run-page.v1.feature). A project's membership file
follows [estate-project.v2](../../../live-circuit/circuit/agent/frontend/contracts/estate-project.schema.json).

## What it keeps and what it names

- **Texts are kept exactly.** The page checks each Gherkin and SEJ against the digest the estate gives. The estate gives no
  digest for fixtures, so the project records the digest of the fixtures it received.
- **Gaps are named, never filled.** A capability with no Gherkin of its own, Gherkin for something else or for an earlier
  revision, or a call chosen while it runs, is named with what is missing. Its SEJ is still in the project. Missing or
  mismatched Gherkin blocks compiling, as the [product contract](../../../docs/sla/product-contract.md) says.
- **A scenario nothing runs is named.** A provider port has SEJ and no scenario. Some capabilities declare scenarios with no
  event or no contract. The rest of the capability still opens.
- **Run on the kernel runs by name.** A stored declaration can't be sent to the kernel as data. The page first asks the
  converter for the SEJ the estate holds now, for the capability and all it calls. If any digest differs from the project's,
  the page names it and starts no run.

## Evidence

**Declared.** Both changes went through Maintenance's Run it on `apply-declared-change`:

| Change | Run | Ended |
| --- | --- | --- |
| The capability, from its source | `817311c5` | `COMMITTED`, capability version 5273308 |
| Its canonical Gherkin | `dcb55d68` | `COMMITTED` |

**Each outcome, through the kernel.** Run from Maintenance's Run it:

| Asked for | Run | Outcome |
| --- | --- | --- |
| Three capabilities with Gherkin of their own | `9d0d1295` | `CONVERTED` |
| Two capabilities, one with only template Gherkin | `684b553f` | `PARTLY_CONVERTED` |
| A capability the estate does not have | `832c964f` | `NOT_CONVERTED` |

The first live run, `7733ed92`, also ended `NOT_CONVERTED`. Maintenance had put the request inside `{ contractId, payload }`,
and this capability reads its fields at the root. Maintenance now sends the shape the input contract declares.

**Projects made by the screens' own controls on staging**, from this checkout's build:

| Client | Chosen | In the project | Create to open |
| --- | --- | --- | --- |
| Web | 5 | 6 capabilities | 24 s |
| Web | 40, by *Select the shown* | 50 capabilities, 237 files listed | 177 s |
| Web | 80, by *Select the shown* | 181 files kept | 104 s |
| Desktop | 2 | 7 files kept | 21 s |

**Runs from inside a converted project:**

| Client | Capability | Run | Outcome |
| --- | --- | --- | --- |
| Web | `read-declared-identities` | `25f3aa6f` | `READ` |
| Web | `read-provider-registry`, which calls `sql-database-reader` | `09e63f5c` | `READ` |
| Desktop | `read-provider-registry` | `22430eee` | `READ` |

**Tests.** [converted-project.test.mjs](../../../live-circuit/circuit/agent/frontend/converted-project.test.mjs) holds each
scenario to rows the converter answered on staging, kept in
[estate-conversion](../../../docs/maintenance/evidence/2026-12-26/estate-conversion/):

`node --import ./tools/frontend-kernel/register.mjs --test live-circuit/circuit/agent/frontend/converted-project.test.mjs`

## What is not done

- **The converter has no saved fixtures.** The capability source takes none, and no declared change adds one to an estate
  capability. The live runs above stand in their place.
- **Its source was written in this repository.** Project code has no control that writes a statement into a step, so the
  converter could not be made there.
- **A large project is slow to reopen.** The 50-capability project took 19 s to read, about 3 s of it in the database. More
  than 80 capabilities chosen together has not been tried.
- **Most canonical Gherkin in the estate is a template.** Of the 779 capabilities `sidefx:capabilities`
  held on December 26, 459 carry only the greeting scaffold that declaring a source without its feature writes, 308 have
  text of their own, 10 name a feature with no text and 2 have none. A project names each one. Someone has to write the
  real Gherkin.
