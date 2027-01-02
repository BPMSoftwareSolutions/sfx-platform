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
| Relationships compared with the source estate's own tables | all 21 agree | once the candidate is kept there |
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

[The source's own relationships](evidence/2027-01-02/mongodb-invocation/source-relationships.json) were read from its
`model` tables for the pinned digest, and compared with the 21 the candidate carries:

| Relationship | Candidate | Source | |
| --- | --- | --- | --- |
| `takes`, `returns`, `calls`, `proves`, `defines` | 4, 4, 3, 5, 1 | 4, 4, 3, 5, 1 | the same pairs |
| `uses` | 4 | 4 | the same scenarios, named differently |

For `uses` the candidate names the mechanic, `sda-authority-transformation-port.v1`. The source names each scenario's
port, then binds that port to three providers. Those three are the mechanic's C#, Node and Python implementations in
the kernel's catalogue. The declaration holds both names side by side, under `interfaceAuthority.portBindings`.

[check-locally.mjs](../../tools/estate-changes/invoke-from-mongodb/check-locally.mjs) repeats the rest: 42 checks in
about twenty seconds. Each provider runs the program its binding declares, through
[local-providers.py](../../tools/estate-changes/invoke-from-mongodb/local-providers.py), against a real MongoDB 8.0
with the estate's driver version. It also runs the declaration the writer writes for the runner, operation by
operation. Two things are stood in for: who is asking, and the vault.

## Why MongoDB works from one host and not the other

The same MongoDB capabilities succeed and fail on the same day. The identity database says which host wrote each run.

| | Works | Fails |
| --- | --- | --- |
| Host | `api-staging.sidefx.io`, written as `sfx-api` | `sidefx-staging-fyfhb9gubneqbpaz`, written as `staging-circuit-capture-v1` |
| Who uses it | The browser and the desktop | An installed command line older than the move |
| Newest runs | `keep-project-version` answered `KEPT` at 17:11 (`1aea89c6`), and in every listed run that day | `keep-project-version` at 17:16 (`dce18064`), `open-project-version` at 17:17 (`6f8e1651`) and 18:21 (`bfeed07d`) |
| First step that differs | `found-opened` opens the credential | `found-opened` finds no entry: `DECLARED_PROVIDER_TARGET_MISSING:entry` |
| `SFX_PROJECT_STORE_MONGODB` stored there | 30 December, runs `5fa99491` and `d1591327` | never; its last credential write was 30 October |

**Cause.** Each host keeps its own credential store. The MongoDB reference was stored only through the first. The
failing step uses the same provider, `sfx-vault-secret-service-reference`, that had just opened
`SFX_IDENTITY_DATABASE` on that host. So the provider and the caller's sign-in both work there. Only the entry is
missing. This isn't the 30 December defect, where a fault in the vault handling looked like a missing
credential: that was in an older provider, and this one is the fix.

**What the comparison leaves open.** Both hosts read one estate, but the working host's runs keep no circuit digest, so
that the two ran the same declaration isn't shown by digest. The working step, `found-opened`, is inferred from its
answer, because its trace couldn't be read from the older host. On 1 January the working host also answered
`open-project-version` with `MONGODB_REQUEST_REFUSED` (`c653d6d6`). There MongoDB itself refused, and why is not established.

**What breaks.** A declared credential reference should resolve the same way on every host that runs the estate. It
doesn't, because the stores are separate and are reconciled by hand.

**An earlier version of this record named the failing host wrongly.** It isn't the one kept for rollback on 5 December. It
is the composite host, recorded as [retired on 1 November](../kernel-target-deployment.md), and it still answers.

Two more reasons to send it no change:

- It refused `author-provider` on all nine admissions with `HOST_TARGET_AUTHORITY_UNAVAILABLE` (X14). Before a run it reads
  the capability's providers one by one, and one of those reads fails. Which one is not established.
- Run `f7d65c11-8dc8-48b8-ae47-248f0aa055aa` was admitted as `sql-database-reader` but ran `append-run-trace-chunks`, and
  that answer came back as the read's own. The five source answers each name their own contract and case.

**The smallest correction** is to make the remaining calls through the host that holds the reference. Nothing new is
needed: no credential, no store, no provider change.

## What is left, in order

1. **Use the host that holds the reference.** See [why](#why-mongodb-works-from-one-host-and-not-the-other).
2. **Declare the provider.** Review it with `author-provider`, then its library, port, identity and binding, one
   receipt at a time. The binding goes on `run-declared-graph`, which every provider-backed capability uses.
   `author-provider` has not yet been asked about a provider with no credential.
3. **Declare the runner.** Publish, then activate.
4. **Keep the candidate**, and read its 21 relationships back.
5. **Run the five cases** on the candidate, and compare them with fresh source runs.
6. **Select it**, read it back, and run the five cases again. Open each run in Run analysis.
7. **Withhold, withdraw and restore**, and confirm that the source is unchanged.

## What the source estate still supplies

The runner is an ordinary estate capability, called through the same operation as any other, with the pilot's ID as its
input. The owner chose this route on 2 January and ruled out publishing it through the API catalogue, for its cost.

So the source estate still supplies the runner, the shared rules and the host's own session. It supplies nothing about
the *pilot*: not its revision, its scenarios or its bindings. Identity stays in its own database, as the
[product contract](../sla/product-contract.md#architecture-components-and-vocabulary) says. The issue's test asks for the
source estate to be unreachable from the target's execution path. The live evidence has to show exactly which reads were
made, and this record must not claim more than that.
