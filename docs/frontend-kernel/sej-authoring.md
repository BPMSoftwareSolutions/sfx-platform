# Authoring and validating SEJ

Start with the canonical feature spec. Use the [SEJ schema](../../.sej.schema.json) to check a
single source while you work, then check the assembled module when its other sources are available.
The [product contract](../sla/product-contract.md) governs migration and retirement.

## Check one file

Run these commands from the repository root. The first checks a draft source. The second checks
an installed module with its evidence.

```sh
node tools/frontend-kernel/validate-sej.mjs --source live-circuit/circuit/kernel/sources/navigation-open.json
node tools/frontend-kernel/validate-sej.mjs live-circuit/circuit/agent/js/parts.sej.json
```

The check runs locally without executing the document or starting a client. An error includes
the file and the JSON path. For example, `$.steps[0].expression.fields.s: path is missing`
points to the first step, inside the expression that supplies the field `s`.

| What you have | Command option | Draft 2020-12 schema location |
| --- | --- | --- |
| One frontend source | `--source` | `#/$defs/source` |
| One Node tool source | `--tool-source` | `#/$defs/toolSource` |
| A frontend candidate awaiting approval or proof | `--candidate` | `#/$defs/candidate` |
| An installed `*.sej.json` module | Give the file path alone | Root, selecting `#/$defs/frontend` or `#/$defs/tool` |

Every generated module begins with a `$schema` reference relative to its final location.
For example, `live-circuit/circuit/footer.sej.json` points to `../../.sej.schema.json`.
The writer computes the path, including when the candidate is still in a temporary folder.
For a standalone draft, select the matching fragment in the table above.
Running the validator without arguments checks all installed
modules under `live-circuit/circuit` and `tools`.

## Read a source

The [navigation source](../../live-circuit/circuit/kernel/sources/navigation-open.json)
keeps the feature spec and the executable source together.

1. Give the source a stable `id`. Declare its inputs in `given`. Navigation reads `deck` and
   `detail`. An input can carry a type, a schema and the classification of its data.
2. Name each step once in `steps`. Steps run in order. Each answer becomes available by name
   to later steps. The last step that ran supplies the result.
3. Write the selection conditions in `outcomes` in priority order. The first `when` that
   evaluates to true wins. Navigation checks the failure `NO_DETAIL` before the final
   `OPENED` success with `when` set to `true`. Put an unconditional outcome last.

### Follow a call

This is the first step of `agent-parts-icon` in [parts.sej.json](../../live-circuit/circuit/agent/js/parts.sej.json).

```json
{
  "name": "invoke-1",
  "runs": "sej-draw-esc",
  "expression": {
    "op": "object",
    "fields": {
      "s": { "op": "path", "path": "n" }
    }
  }
}
```

The expression reads `n` from the input and builds a request with one field, `s`. The step
runs the source `sej-draw-esc`. The next step reads its answer with
`{ "op": "path", "path": "invoke-1.value" }`.

| To do this | Use |
| --- | --- |
| Read an input or an earlier result | `path` with a dotted path. An empty path reads the whole value. |
| Read a local binding | `path` with `from` set to a name bound by `let`, `as` or `into`. |
| Keep JSON verbatim, even a record with an `op` key | `literal` with `value`. |
| Evaluate the members of a record or list | `object` with `fields`, or `array` with `items`. |
| Reuse a transformation in this source | `call` with a `target` from `named` and the input in `value`. |
| Enter another source | A step with `runs`. A standalone draft can reference a source that will be linked later. |
| Request a host operation | A step with `provider` and a request expression. A step can select only one of `provider` and `runs`. |

To look up an operator, search for its name in `#/$defs/expression`, or `#/$defs/toolExpression`
for a Node tool. Each matching branch lists the required fields and the allowed optional fields.
Only the tool profile accepts `node-*` operators.

## What the migration supplies

For a JavaScript migration, the writer generates the mechanics. Keep the authoring work to
the spec, input types, outcome names and failures visible only as crashes. If the writing
differs from the original, revise the general rule and regenerate the document.

The migration tools assemble the source map, module boundary, writer trace, parity records
and fixtures. The frontend installation also carries approval and proof. The validator checks
their structure and cross-checks names, references, recorded digests and counts. Only the
migration checks recompute the digests, establish parity and run the fixtures through the
kernel. Retirement still requires the original to move unchanged alongside the addition of
one adjacent SEJ document.

## Maintain the contract

The root file is generated from the shared source, writing and manifest contracts plus the
operator signatures and module rules in the [schema builder](../../tools/frontend-kernel/build-sej-schema.mjs).
When those contracts change, regenerate the schema and check it against the operator catalogues
and installed files.

```sh
node tools/frontend-kernel/build-sej-schema.mjs
node --test tools/frontend-kernel/validate-sej.test.mjs
node tools/frontend-kernel/validate-sej.mjs
```
