# Invoke a capability whose declaration is resolved from MongoDB — 2 January 2027

> **Superseded the same day.** The reason given below for `ADMISSION_INVALID` is wrong, and the runner is now built. See
> [Run a capability from its MongoDB revision](../../../docs/maintenance/mongodb-invocation-2027-01-02.md).
> [check-locally.mjs](check-locally.mjs) repeats its local evidence. What follows is the history of the two probes.

Two declarations that answer one question: can a declared capability execute an
authority graph handed to it as data, rather than one read from the estate
database? The [migration record](../../../docs/maintenance/mongodb-migration-2027-01-01.md)
holds the work these belong to, and the evidence for everything claimed here.

That question is the whole of the decisive test in issue 101. The graph is
already in MongoDB: read back byte for byte, proven to be the pinned revision,
and proven self-contained — every port in it binds
`sda-authority-transformation-port.v1` to a transformation held in the same
document, with the contract's schema beside it. What was missing was something
to run it without the estate in the path.

## probe-graph-runner.capability

Three operations: admit a request naming a graph, hand it to
`sda-semantic-execution-graph-execution-port.v1` with an empty config, answer
what came back. The smallest declaration that would settle the question.

**The estate admits it.** Declared through
`sfx-api capability author --dsl`, which submits the governed
`capability-from-dsl` change. Run `a2236f3b-f5b5-0861-3bf9-f1f2d1f657a5`
answered `disposition: COMMITTED` with
`DECLARE_CAPABILITY_DOCUMENT · INSTALLED`:

| | |
| --- | --- |
| Source digest | `sha256:53475cacbeafac6eecb523e9f210c1d950d05350ef3f7de64310ae3f6ecb9b2c` |
| Document digest | `sha256:a9a7c9c580ef63fa1b918184a7badf8981ecfbc679d285eb91dfd1c63acaa715` |
| Capability | `111993`, version `5273389`, definition `271641` |

Maintenance draws it whole at
`/circuit/maintenance?open=probe-graph-runner&namespace=sidefx:capabilities`:
three operations, the request's `authorityGraph`, `contractId` and
`scenarioInput`, and both outcomes.

**No run of it is admitted.** `capability observe probe-graph-runner` answers
`CELL_EXECUTION_FAILED: ADMISSION_INVALID` for the migrated graph and for
`{"authorityGraph":{},"scenarioInput":{}}` alike, so the request contract is not
what refuses it. The same Maintenance drawing names the reason: its provider
panel carries `PLATFORM PORT ×2 · sda-authority-transformation… · Platform
mechanic` and the Node runtime kernel, and operation 2 appears in neither. The
graph-execution port has no declared platform mechanic, and a capability that
binds a port without one cannot be admitted.

## probe-port-control.capability

The control, and the reason the finding above is about the port and not about
the declaration: the same three operations with the graph-execution port
replaced by a transformation that answers `{"ok": true}`. If this one is
admitted and runs, the port is the only difference between them.

It runs: run `36b0a0b0-9cc0-4372-afd0-feaaa83a317b` answered `{"ok": true}`. Its
declaration was submitted as run `3de678e3-60fb-eb0c-9c09-f5d5ba7f6703`:

```
sfx-api run 3de678e3-60fb-eb0c-9c09-f5d5ba7f6703 --json
```

## What is not here

No rule that writes a declaration from a feature's compiled circuit, as the
[Release window](../../../live-circuit/circuit/agent/frontend/data/interface/prepare-capability-declaration.feature) has.
These two are probes, written by hand to find what works, and a probe is a
finding rather than a delivery. The runner they were written to qualify is not
built: it waits on the platform mechanic the finding names, and on the governing
process, because it decides how every converted capability executes.
