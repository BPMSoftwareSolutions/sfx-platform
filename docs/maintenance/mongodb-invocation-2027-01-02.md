# Run a capability from its MongoDB revision — 2 January 2027

A dated record for [issue 101][issue]. It follows the [migration record](mongodb-migration-2027-01-01.md),
which proved that the [pilot](../mongodb/SideFX-MongoDB-Pilot.md#first-capability-to-restore) reaches MongoDB
byte for byte. This one covers running it from there. Where it disagrees with [`sla/`](../sla/), `sla/` governs.

[issue]: https://github.com/BPMSoftwareSolutions/sfx-platform/issues/101

## Where it stands

Everything below passes on a local MongoDB, with the features' own circuits and the runtime kernel's own compiler
and executor. **None of it is declared on staging yet, so the decisive test has not been run.**

| The issue asks for | On a local MongoDB | On staging |
| --- | --- | --- |
| The exact bytes, kept once and read back | holds | the declaration only, on 1 January |
| Relationships rebuilt, each naming the place that says it | 21 hold | not yet |
| Relationships compared with the source estate's own tables | not done | not yet |
| The five cases run on both sides, with whole answers equal | holds | the source side only |
| Select, then read the selection back | holds | not yet |
| Run the selected revision with the source estate out of the path | holds | not yet |
| Interrupt, resume and repeat | holds | repeat only, for the declaration |
| Withhold the revision and get an explicit failure | holds | not yet |
| Withdraw and restore | holds | not yet |

## What was in the way

The migration record said a capability that binds the graph-execution port is refused with `ADMISSION_INVALID`
because the port has no platform mechanic. **That reading was wrong.** On 2 January the same probe, unchanged, was
admitted and ran (run `dac5a868-8aa6-49c5-b3da-c73a6508c5b2`). It stopped further on:

```
SEMANTIC_EXECUTION_GRAPH_OVERLAY_BINDING_MISSING: 'sda-semantic-execution-graph-execution-port.v1'
```

`resolve-language-service` binds no such port, had been refused the same way, and was admitted the same day. Why the
refusal cleared is not established. What the new message names is ordinary: `run-declared-graph` has no rule that
says which provider answers that port. Declarations can supply one.

## What is built

| Piece | Feature |
| --- | --- |
| The provider that runs a declaration held outside the estate | [held-graph-provider.feature](../../tools/page-circuits/features/held-graph-provider.feature) |
| The writer of a candidate from its pinned source | [prepare-mongodb-revision.feature](../../tools/page-circuits/features/prepare-mongodb-revision.feature) |
| The runner | [invoke-capability-from-mongodb.feature](../../tools/page-circuits/features/invoke-capability-from-mongodb.feature) |
| The writer of a selection, a restore or a withdrawal | [select-mongodb-revision.feature](../../tools/page-circuits/features/select-mongodb-revision.feature) |
| The writer of the runner's declaration, extended for a step that takes no credential | [prepare-capability-declaration.feature](../../live-circuit/circuit/agent/frontend/data/interface/prepare-capability-declaration.feature) |

Keeping, opening and moving a revision are `keep-project-version` and `open-project-version`, already live. Each
capability has one MongoDB project, `estate-<capability>`, with two heads. `candidate` is what was migrated.
`selected` is what runs. Selecting moves the second head to the files the first one names, so both name one list of
files by one digest.

### The provider

It calls the kernel's own `compile_semantic_execution_graph` and `execute_semantic_execution_graph`. Its program is
instructions only, with no source text. Its list of providers is closed and holds one: the kernel's in-memory
provider. A declaration that names anything else stops with an explicit error. Three were tried: a SQL Server
statement port, the MongoDB read port and the port that calls another capability.

### The runner

It confirms the person, reads the `selected` head, checks the version, the list, the declaration and the bindings
against their digests, and only then runs. Its answer names the revision, both digests, the compiled graph's digest,
each scenario visited and the provider used. It never asks the estate for the capability, and has no other path to
it.

A provider can say it ran when it didn't finish. An answer counts only when the run completed and reached the
capability's own root scenario. Otherwise the outcome is `NOT_FINISHED` and there is no answer. Those two cases are a
recorded reply with one fact changed.

## Two differences from the source

- **`invoke-scenario` has another provider.** The source binds it to `node:provider:invoke-scenario`. The revision
  binds it to the in-memory provider, so that one language runs the whole declaration. The writer names this under
  `rebound`. All five answers are equal.
- **Input isn't checked against the contract on either side.** The source accepted a record with no `observedWindow`
  (run `f21dd2e2-1448-4123-8926-7b94fca310e6`), though its contract requires one. The revision does the same, to
  match.

## Evidence

[The source runs](evidence/2027-01-02/mongodb-invocation/source-runs.json) hold the pilot's five runs on staging, with
each input and answer.

[check-locally.mjs](../../tools/estate-changes/invoke-from-mongodb/check-locally.mjs) repeats the rest: 42 checks in
about twenty seconds. Each provider runs the program its binding declares, through
[local-providers.py](../../tools/estate-changes/invoke-from-mongodb/local-providers.py), against a real MongoDB 8.0
with the estate's driver version. It also runs the declaration the writer writes for the runner, operation by
operation. Two things are stood in for: who is asking, and the vault.

## What is left, in order

1. **Sign in to the current API host.** The browser, the desktop and this repository's client use
   `api-staging.sidefx.io`. The installed client that made the 2 January runs is older, and uses the Azure host this
   repository's client calls retired. Both read the same runs. No change goes through the retired one. `AGENTS.md`
   and the product contract still say the API host is on Azure.
2. **Declare the provider.** Review it with `author-provider`, then its library, port, identity and binding, one
   receipt at a time. The binding goes on `run-declared-graph`, which every provider-backed capability uses.
   `author-provider` has not yet been asked about a provider with no credential.
3. **Declare the runner.** Publish, then activate.
4. **Keep the candidate**, and compare its relationships with the source estate's own tables.
5. **Run the five cases** on the candidate, and compare them with fresh source runs.
6. **Select it**, read it back, and run the five cases again. Open each run in Run analysis.
7. **Withhold, withdraw and restore**, and confirm that the source is unchanged.

## A limit to decide on

The API host finds the capability a request names in the estate database. That holds for the runner too, so the
host's own first read of the *runner* still touches SQL Server. Nothing about the *pilot* is read there: not its
revision, its scenarios or its bindings. Identity also stays in its own database, as the
[product contract](../sla/product-contract.md#architecture-components-and-vocabulary) says.

For the same reason a request names the runner and passes the capability as input. Naming the pilot itself would
resolve it from the source estate. Whether that meets "the same API operation" and "source estate unreachable" is
the owner's decision.
