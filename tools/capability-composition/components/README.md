# Capability composition components

Status: in progress, 2026-11-09. Seven of the nine composition procedures are ported to Node and match the
procedures' retained outputs exactly. `decompose` and `clone` and the writers remain.

The authoring invariants should not depend on estate objects that any estate change can alter. These components
hold the logic of the nine `analysis.capability_composition_*` procedures in versioned, tested Node code. The estate
supplies declarations and data through a port of direct statements, and no stored procedure is called. They are meant
to run in the runtime kernel as a declared Node provider, which supplies the estate connection. This repository holds
no client, connection string or credential.

| Procedure | Component | Estate access |
| --- | --- | --- |
| `capability_composition_feature` | `composeFeature` (`feature.mjs`) | none |
| `capability_composition_contracts` | `composeContracts` (`contracts.mjs`) | none |
| `capability_composition_mechanic` | `composeMechanic` (`mechanic.mjs`) | an installed definition, for `mechanic.from` |
| `capability_composition_proof` | `composeProof` (`proof.mjs`) | none |
| `capability_composition_assemble` | `assembleCandidate` (`assemble.mjs`) | current model, platform ports declared and not technical debt, capability exists; the DSL compiler |
| `capability_composition_scaffold` | `composeScaffold` (`scaffold.mjs`) | as assemble |
| `capability_composition_draft` | `composeDraft` (`draft.mjs`) | content retained by digest, capability in the model |
| `capability_composition_decompose` | not yet | retained DSL, engineering ledger, installed definition; the compiler |
| `capability_composition_clone` | not yet | as decompose and assemble |

## How they reproduce the procedures

- `sql-json.mjs` gives Node the procedures' JSON and string semantics: `JSON_QUERY` returns the request's own
  text, `JSON_VALUE` is lax and limited to 4000 characters, comparisons ignore trailing spaces, and the estate's
  default collation is case-insensitive. Digests are SHA-256 over UTF-8, as the procedures compute them.
- `engineering-change-objects.mjs` is the components' own reading of the writer's one-object rule. The procedures
  call the estate's `analysis.fv_engineering_change_objects` for that rule.
- Where a procedure would raise a SQL error rather than refuse (for example a non-numeric `inquiries` key), the
  component throws `SqlError`.

## Ports

- `estate`: `estateReads(query)` in `estate-port.mjs`, over statements on `source.current_model`,
  `model.capability`, `model.identity_namespace`, `model.estate_capability`, `source.content_object` and the catalog.
- `compiler`: `compile(source, estateModel)`, returning a `capability-dsl-compilation` result. Today this is the
  estate's `analysis.compile_capability_dsl`.

## Tests

`node --test tools/capability-composition/components/tests/`

- All nine retained candidates (`build/candidates`) are reproduced member for member: DSL, digests, compile receipt,
  procedure, proof, contracts and diagnostics. The compiler's receipts are replayed from those candidates.
- The six injected faults in `qualification/qualify.sql` are each refused at the same altitude and code.
- The live first-call obligations in `delivery/10-firstcall-*` are met by seven components; decompose and clone are
  marked to do.
