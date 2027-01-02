# The language service, declared in the estate

**2 January 2027 · staging estate · declared; its first run refused**

[`resolve-language-service`](../../live-circuit/circuit/agent/frontend/data/interface/resolve-language-service.v1.feature)
reads the file an engineer has open by the rules of the language it is written in: the namespace it
declares, everything it brings in, what the project depends on, and where a name is defined. A
language is a row of words, never code. It was built and proven in the frontend kernel on
2 January 2027, and this records declaring it in the staging estate database, where the nine native
scenes name it as the need `language-services`.

## What is declared

| | |
| --- | --- |
| Capability | `resolve-language-service` in `sidefx:capabilities` |
| Declared by | `capability-from-dsl`, run `f69ecc33-c794-2664-954a-01b25a640f8c`, receipt `COMMITTED` / `INSTALLED` |
| Source | [`resolve-language-service.capability`](../../tools/estate-changes/resolve-language-service/resolve-language-service.capability), 20,206 bytes, `sha256:6e058c04cb42bb1f1321aea80e9baf6f1c9c34e6303309164e49390913bfb0c4` |
| Document | `sha256:09f8f9633007c3ed58ab038c8b14a4bc166837745d6e151b33ef4ee99245d23e` |
| Definition | `sha256:75a24b40e390901d1a191b78b65bcd97d02713c6ca64e17cfcde1fae245551c0` |
| Scenario | `resolve-language-service`, root, terminal, scenario version `114830` |
| Contracts | `resolve-language-service-request.v1` in, `source-context-reading.v1` out |
| Operations | `held → read → needs → found → ended`, ordinals 0–4, each binding `sda-authority-transformation-port.v1` |

The capability names no provider, because it reads the files it is handed and calls nothing.

The declaration is written from the feature by
[`declaration.mjs`](../../tools/estate-changes/resolve-language-service/declaration.mjs), and
[`declaration.test.mjs`](../../tools/estate-changes/resolve-language-service/declaration.test.mjs)
fails when the two disagree: 21 checks, holding. It moves every path of the compiled circuit onto the
two names an estate transformation sees — `input`, its predecessor's value, and `root`, the request —
and states the one place the estate's shape is not the page's: a pipeline cannot reach past its
predecessor, so each step answers what the steps after it read, under the step's own name, beside its
own value. Which names travel is read off the circuit, not chosen. The check then runs the estate's
pipeline through the repository's own evaluator on all nine of the feature's cases, and the answers
agree with the page's.

The source the estate minted is byte-for-byte the file this repository keeps: both are
`sha256:6e058c04…`, 20,206 bytes.

## An outcome's meaning is not its position

`model.declare_capability_document` derives an outcome's classification from where its status stands
in the result contract's enum — the first a success, every later one a failure — and refuses a
declaration that says otherwise:

```
CAPABILITY_DOCUMENT_OUTCOME_VARIANTS_NOT_READ_STATUSES
```

This feature declares two successes. `READ` is the file read; `FOLLOWED` is the name followed to the
file and the line that define it. Both are successes on the screen, and the feature settles that.

**The rule is narrower than the estate's own data.** Of 736 scenario versions in the staging estate,
**46 already declare two or more successes, and one declares nine** — so a second success is ordinary
here, and the check contradicts declarations the estate already holds. Only
`declare_capability_document` carries it: `model.declare_scenario`, which actually writes the
variants, does not, and neither does `model.reconcile_scenario_variants`, the writer the estate has
for exactly this.

So the declaration is made in two governed changes, and the second is the feature's own table:

| | |
| --- | --- |
| Change | `scenario-variant-reconciliation`, from [`reconciliation.json`](../../tools/estate-changes/resolve-language-service/reconciliation.json) |
| Run | `ca2c46c7-f928-57c3-994d-502fecc535a7`, receipt `COMMITTED`, `variants_updated: 1` |
| Verdict | `v2_set_match` `MATCH`, declared and actual digests both `aec00d07…` |

Read back from `model.outcome_variant` afterwards:

| Outcome | Classification |
| --- | --- |
| `READ` | success |
| `FOLLOWED` | success |
| `UNRESOLVED` | failure |
| `UNREAD` | failure |

The document therefore names no classification, and the change beside it names all four. Both are
written from the feature by the same rule, and the check holds them to it.

## Its first run is refused

> **Later the same day the refusal had cleared.** Run `6edba296-136d-421d-807f-027d12e60b30` was admitted, and stopped with
> `OVERLAY_BINDING_MISSING: 'matches-all'`: the estate binds no provider to that operation. Why the refusal cleared is not
> established.

Every request sent to the declared capability is refused before a run is admitted:

```
CELL_EXECUTION_FAILED: ADMISSION_INVALID
```

Five attempts, on four of the feature's cases and on a deliberately incomplete request. An
incomplete request is refused the same way as a complete one, so the admission does not turn on the
input. `evidence.run` holds **no run at all** for `resolve-language-service`, so nothing was admitted.

A control settles that the route itself works: `walk-a-page`, declared the day before through the
same change and invoked the same way, answered on run `b06d2af9-7d6c-ca9a-3891-48e951281c63` —
`REFUSED`, *"Name the address of the page."*, which is its own refusal on an empty address, reached
through a real run.

What the estate says about the declaration, read back:

| Read | Answer |
| --- | --- |
| `analysis.fv_capability_topology_violations(34, 'resolve-language-service')` | no rows: the estate finds nothing wrong with it |
| `model.capability_scenario` for both capability versions | scenario version `114830`, 4 variants, 1 outcome |
| `model.execution_operation` by authority version | version `125256` holds exactly the five operations, ordinals 0–4; the greeting scaffold sits in the prior version `125255`, as `walk-a-page`'s does in its own |
| `model.port` in `sidefx:capability:resolve-language-service` | the five ports and the scaffold's, profile `consumer-interface-authority.v1`, as `walk-a-page`'s are |
| `model.contract` | all three contracts declared, the scaffold's greeting included |
| `/sfx/v1/circuits` | present, 934 entries, one root scenario, its promise |
| `/sfx/v1/estate-execution/coverage` | `platform-hosted-execution-v1` current to the second |
| `read-capability-details` | `NOT_FOUND`, as it answers for declared capabilities it cannot read |

So the declaration is conformant by the estate's own reading, selected, and in the catalogue, and the
refusal is upstream of the run. The cause is not established. **It is not a limitation of SEJ and not
a gap in the feature**: what remains is to find which read the admission resolves the capability
through, and why this capability is not in it. Chasing it further was stopped here rather than
guessed at.

Nothing about this is asked of the API host or the runtime kernel.

## What it still waits for

The page reads through the circuit today, on the frontend kernel. The experience contract kinds
`resolve-language-service` a backend capability, so the need `language-services` reports served only
while the active host catalogue lists it and a caller can reach it. The declaration is in place; the
first admitted run is what is left.
