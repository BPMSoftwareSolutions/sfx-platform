# Capability composition components

Status: in progress, 2026-11-09. All nine composition procedures are ported to Node and reproduce the
procedures' retained outputs. The writers and a Node port of the estate's DSL compiler remain.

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
| `capability_composition_decompose` | `decomposeCapability` (`decompose.mjs`) | newest retained DSL, the declaring ledger row, the installed definition; the compiler |
| `capability_composition_clone` | `composeClone` (`clone.mjs`) | as decompose and assemble; the compiler twice, for fidelity |

## How they reproduce the procedures

- `sql-json.mjs` gives Node the procedures' JSON and string semantics: `JSON_QUERY` returns the request's own
  text, `JSON_VALUE` is lax and limited to 4000 characters, comparisons ignore trailing spaces, and the estate's
  default collation is case-insensitive. Digests are SHA-256 over UTF-8, as the procedures compute them.
- `engineering-change-objects.mjs` is an exact port of the estate's `analysis.fv_engineering_change_objects`, the
  writer's one-object rule. The definition digest decompose reports is computed here as the estate's
  `analysis.fv_object_definition_digest` computes it for a module: SHA-256 of the definition's UTF-8 bytes.
- Where a procedure would raise a SQL error rather than refuse (for example a non-numeric `inquiries` key), the
  component throws `SqlError`. Two procedure behaviours are not reproduced: clone's identity map loops forever on
  a null text, which the component skips, and decompose has no column-signature digest for a non-module object.
- Clone keeps one procedure behaviour that weakens "fidelity is computed": when either compile returns no document
  without failing, no section is compared and the clone can still compose. Change it only as a deliberate revision.

## Ports

- `estate`: `estateReads(query)` in `estate-port.mjs`, over statements on `source.current_model`,
  `model.capability`, `model.identity_namespace`, `model.estate_capability`, `model.capability_dsl_source`,
  `model.engineering_change`, `source.content_object` and the catalog.
- `compiler`: `compile(source, estateModel)`, returning the compiler's result text: status, document digest, the
  `sidefx-capability-authority.v1` document and diagnostics. Today this is the estate's
  `analysis.compile_capability_dsl` (98,616 characters of T-SQL), which a Node port should replace.

## Tests

`node --test tools/capability-composition/components/tests/`

- All nine retained candidates (`build/candidates`) are reproduced member for member: DSL, digests, compile receipt,
  procedure, proof, contracts and diagnostics. The compiler's receipts are replayed from those candidates.
- The six injected faults in `qualification/qualify.sql` are each refused at the same altitude and code.
- The clone of `csharp-widest-vertical-path` (`qualification/clone-candidate-sandbox.json`) is reproduced from its
  source state, recovered by reversing the identity map: the recovered DSL and installed definition hash to the
  digests the estate copy recorded. The clone equals the retained candidate member for member, with all five fidelity
  verdicts `EQUIVALENT`, except the digests of compiled documents. Those come from `tests/document-compiler.mjs`,
  a stand-in for the estate compiler, until the compiler is ported.
- Decompose is `DECOMPOSED` and scaffold-conformant with the source's lineage; an unretained source, equal or missing
  identities, and a source the target cannot reproduce are refused as `qualify.sql` expects.
- All nine live first-call obligations in `delivery/10-firstcall-*` are met.
