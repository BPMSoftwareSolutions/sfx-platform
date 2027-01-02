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

## What stops the staging run

A caller signs in once and names a capability. The estate resolves its declaration, its providers and its credentials.
**Choosing an endpoint is no part of that.** On 2 January `resolve-equity-market-price-evidence` was called that way for
MSFT, with no endpoint given, and answered `EQUITY_MARKET_PRICE_EVIDENCE_RESOLVED` (`06f60545-434a-4fb1-84e3-ec78f6878ba8`).
Earlier versions of this record said to sign in to, or call, another host. That was wrong.

Three faults were seen through that session. Each is repaired where it is, never by sending the caller elsewhere.

| Fault | Seen on | Cause |
| --- | --- | --- |
| The MongoDB credential doesn't resolve: `DECLARED_PROVIDER_TARGET_MISSING:entry` | `open-project-version` (`6f8e1651`, `bfeed07d`) and `keep-project-version` (`dce18064`), at the step that opens it | `SFX_PROJECT_STORE_MONGODB` is missing from the credential store that answered |
| `HOST_TARGET_AUTHORITY_UNAVAILABLE` (X14), before any run starts | `author-provider`, 13 of 13. Other calls met it now and then and passed when repeated | not established |
| `Maximum impersonation nesting level exceeded (limit 32)` | the first MSFT call (`0b974ed7`) | probably a database connection reused without a reset; not confirmed |

**The credential.** The same capabilities answered `KEPT` from the web app that day, as late as 17:11 (`1aea89c6`). The
identity database shows that the reference was stored twice, on 30 December (`5fa99491`, `d1591327`), both times from there.
It was never stored where the command line's runs read it. In the same failing run, the same provider had just opened
`SFX_IDENTITY_DATABASE`. The sign-in, the provider and the rule all work, and the entry is missing.
The repair is to store it: the person who holds the value does that with `store-credential`. Calling from the web app
instead, or signing in elsewhere, is not the repair.

**X14.** The provider review was refused again in under a second just after the host came back from a restart, so stale
connections don't explain it.

**Check each answer.** Run `f7d65c11-8dc8-48b8-ae47-248f0aa055aa` was admitted as `sql-database-reader` but ran
`append-run-trace-chunks`, and returned that answer. At least 40 of 68,120 kept runs show the same mix-up, mostly with
the host's own record-keeping. So press one call at a time, check that the answer names its own contract, and read every
change back.

## What is left, in order

1. **Repair the first two faults** in [what stops the staging run](#what-stops-the-staging-run): the missing MongoDB
   reference, and the refusal of `author-provider`.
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
