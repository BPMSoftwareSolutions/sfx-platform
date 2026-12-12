# The estate's scenario graphs read: a prepared declaration

Proposed, 2026-12-12. Nothing here is published. This is a dated record of a declaration prepared for the API capability catalogue.
The [capability experience skill](../../implementation-skills/capability-experience/README.md) says where it is used. Publishing it
needs the owner's word.

## Why

The experience sweep counts what the estate holds: each designation's capabilities, and every operation placed by its kind or found
as a class with its route. Until now that took two reads of every capability (its entry scenario read and its details read). That
was 1,735 reads of about 400 KB each on 2026-12-11, 107 minutes, holding the host's request kernels the whole time, to use about
3% of what was read. No published read lists operations by kind across capabilities.

This declaration is that read. It serves every capability of the current model, a page of 100 at a time, so the whole estate is
nine or ten reads. Maintenance's sweep counts operations by kind from it too.

## The command: `read-estate-scenario-graphs`

- **Route:** `GET /estate-model/scenario-graphs?after=<capability>`, its input `{ "after": "$query.after" }`. The client lets out
  only the cursor (`clients/api/workspace.mjs`, `/workspace/estate-model/scenario-graphs`).
- **Answer** (`estate-scenario-graphs.v1`): `{ contractId, model, next, capabilities }`. Each capability has its `id`,
  `namespace` and definition `digest`. Its `scenarios` each have an `id`, a `digest`, whether there is an `event`, and how many
  input contracts or execution authorities are left `unresolved`. Each scenario's `operations` are in order, each with its
  `id`, `kind`, the `port` it is bound through and the `target` scenario it runs. `next` is the page's last capability, or null on
  the last page.
- **Its codes:** `ESTATE_SCENARIO_GRAPHS_CURSOR_INVALID` answers a cursor that is not a capability's ID.
  `ESTATE_SCENARIO_GRAPHS_UNAVAILABLE` answers when the reader returns no page.
- **Steps:** the three every SQL read of the catalogue has. *prepare* builds the reader's request. *read* invokes
  `sql-database-reader` on `sfx-estate-database`. *answer* parses the page into its contract.
- **The statement** ([statement.sql](statement.sql)) reads `source.current_model`, then `model.estate_capability` and the
  capability, scenario, event, input, operation, port and scenario-invocation tables. It finds the page's keys first, into a
  narrow table, and only then draws those keys' scenarios and operations. That keeps a wide join from waiting on a memory grant,
  and keeps each page well under the reader's 30-second stop. Its id columns are BIN2, as staging's `model.*` id columns are.

## Its fixture twin: `read-estate-scenario-graphs-fixture`

The twin has the command's prepare and answer steps unchanged. Its read step is the estate's declared-read provider on
`sda-embodiment-plan-port.v1` ([estate-provider.json](estate-provider.json), as generation 55's `read-estate-sql-object-fixture`
declares it). That step answers with a retained page:

- the page is run 321bffd5's 15 capabilities, read through the shared reader (`workbench/js/graph-of.js`), put in the read's
  contract;
- the fixture expects the page the answer step makes of it, a success. It never expects a refusal or an empty page.

At activation the publisher runs it on the kernel, with only the reader mocked.

## Files

- [statement.sql](statement.sql): the statement, as the plan declares it.
- [plan.json](plan.json): both commands as the page's *New command* form takes them (the steps template: id, method, path,
  meaning, route meaning, output, telemetry, route input, steps), and the twin's fixture. It is made by
  [plan.mjs](plan.mjs) (`node docs/capability-experience/estate-scenario-graphs/plan.mjs`).
- [check-localdb.sql](check-localdb.sql): the statement run once in a throwaway LocalDB database, over a stub of only the tables
  it reads, with staging's collations. [check-localdb.pages.json](check-localdb.pages.json) holds the three pages it answered.
  That is stub output, never an estate answer.

## What is checked, 2026-12-12

- **The statement compiles and answers its contract** on the LocalDB stub. It read 203 capabilities in three pages (100, 100
  and 3), each `next` the page's last capability and the last null. It left out a capability of an older model. Every operation
  kind came back, read whole and in part. It answered a capability with no scenario, and one with an unresolved input, as
  publishing no boundary.
- **`live-circuit/circuit/experience-sweep.test.mjs`** holds the rest:
  - the client's route lets out the cursor alone;
  - both commands compile, through the page's own form, into a publication over generation 54's commands. The command keeps
    its route and its input; the twin has no route; every active command stays;
  - the twin is the command outside its mocked read, and the SEJ engine makes its answer of the mocked page into the
    fixture's expected page;
  - the stub pages chain and carry every kind;
  - the sweep counts the estate from them, offline.
- **Sizes:** the command's steps are 9 KB, and the twin's 38 KB, most of it the retained page.

## What is not checked yet

- How long a page takes on staging, and so whether 100 a page stays well under the reader's 30-second stop. Measure it at the
  first sweep, and change `@page` in the statement if it does not.
- The twin's kernel run, which happens at activation.
- The estate's own counts, which come from the first sweep after activation.

## Publishing it, on the owner's word

1. Read `/sfx/v1/host-catalog/active` right before publishing. The SEJ engine integration session is declaring estate reads too
   (`read-capability-feature`, `read-capability-operations`, `read-capability-fixtures`). Whoever publishes second publishes on
   top of the other's activation.
2. In the desktop app's API catalogue, stage `read-estate-scenario-graphs` through *New command* (steps template) with every
   field of `plan.json`. That includes the route input. The fixture-staging driver of 2026-12-11 does not fill it, so add
   `routeInput` to its fields. Then stage the twin, and add its fixture.
3. Capture the publication request, and hold it to `plan.json` before pressing *Publish*. Then press *Activate*.
4. Run `node live-circuit/circuit/experience-sweep.mjs` and record its counts and its time in the skill.
