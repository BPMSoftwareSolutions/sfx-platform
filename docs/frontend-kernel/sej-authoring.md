# Authoring and validating SEJ

Start with the canonical feature spec. Use the [SEJ schema](../../.sej.schema.json) to check a
single source while you work, then check the assembled module when its other sources are available.
The [product contract](../sla/product-contract.md) governs migration and retirement.

Every new tool that reads or writes SEJ as a step of the work is a
[deterministic SEJ project in Project code](../sla/product-contract.md#every-tool-is-an-sej-project-in-project-code). The commands
below are existing scripts. They keep this documented use until a project replaces them. Build nothing new on them.

## Generate SEJ from one JavaScript file

Use the [coding agent's conversion loop](../../live-circuit/circuit/agent/js/frontend-loop.js).
The reader takes the original JavaScript and the selected mapping. The agent answers only
the [turn contract](../../live-circuit/circuit/agent/frontend/contracts/frontend-turn.schema.json).
The loop gets a fresh writing from the reader and projects the feature spec from that writing.

To practise on one file, run either command from the repository root.

```sh
node --import ./tools/frontend-kernel/register.mjs tools/frontend-kernel/writing/generate.mjs question circuit/playback-clock.js
node --import ./tools/frontend-kernel/register.mjs tools/frontend-kernel/writing/generate.mjs rehearse circuit/playback-clock.js
```

`question` accepts a frontend inventory ID, including an active file. It prints the model's
input: the outline and, for each source, the numbered lines it was written from with their
comment. Keep the rest of the file, example values, recorded calls and classified data out of
the model conversation. The loop asks nothing when a line could hold a credential. A `rehearse` run uses the retained answers for the clock or
`circuit/navigation.js`. It regenerates the sources from the retired JavaScript, verifies the
recorded parity digest, runs every fixture through both paths and checks the assembled candidate
against the installed module. Add `--json` for the candidate without the installation proof.
Both commands qualify the local parser declaration and leave the checkout unchanged.

### Answer a conversion turn

Use the person's stated purpose, the outline and each source's own lines. Say what those lines do, in the
words of the person or caller they serve. Return one JSON object containing these five fields.

| Field | What to supply |
| --- | --- |
| `names` | For each success, map `<source>#done` to an uppercase outcome ID. Keep the other outcome IDs unless the conversation supplies a thrown-message slot. |
| `types` | Map every source ID to its input names and types. Use an empty object for a source with no inputs. |
| `feature` | Set status to `proposed-for-review`. Supply a baseline, providers and one spec per source. For each provider key copy its kind and any spec reference, then add `says`. Describe each input and final outcome. Give every outcome a scenario whose `ends` names it. The loop derives contracts, event IDs, provider steps, classifications and fixture links. |
| `failures` | Include only observed crash conditions with their source, outcome ID, reason and predicate. Use operators admitted by the selected mapping. |
| `holes` | Supply readings only for the listed lines and syntax kinds in order. A reading is a proposal. An unresolved hole keeps the original active. |

Keep the reply stable once it passes. If `failed` names a check, correct that part in the same
conversation. The loop returns only the first failing check. It stops when the reply repeats.
Changing just a sentence reuses the writing and the observations. A repeated failure cannot
produce a candidate.

### Prepare an exported-function module

Use the [recorder workflow](../implementation-skills/frontend-kernel/README.md) to capture
real calls. Pass the agent's answer as `--turn` alongside the journal for that file.

```sh
node --import ./tools/frontend-kernel/register.mjs tools/frontend-kernel/writing/prepare.mjs <inventory-id> <calls.jsonl> --turn <reply.json>
```

For a live conversion, have the [CLI signed in](../sla/product-contract.md#calling-a-capability-needs-no-endpoint)
and put `--model` last.
Do this only when the person has asked for model work. Each `ask` starts at most one
new model run. A pending result gives the ordered IDs to append on the next invocation.
Keep the file, calls and rules unchanged. A completed sequence prepares the candidate.

```sh
node --import ./tools/frontend-kernel/register.mjs tools/frontend-kernel/writing/prepare.mjs <inventory-id> <calls.jsonl> --model ask
node --import ./tools/frontend-kernel/register.mjs tools/frontend-kernel/writing/prepare.mjs <inventory-id> <calls.jsonl> --model ask <prior-run-ids...>
node --import ./tools/frontend-kernel/register.mjs tools/frontend-kernel/writing/prepare.mjs <inventory-id> <calls.jsonl> --model verify <all-run-ids...>
```

The last command prepares the same candidate from a completed sequence without admitting
another run. An unresolved writing or a missing successful observation for an export stops
the request before it reaches the model. The proof still replays the actual calls.

The command compares the original exports with their SEJ stand-ins. The candidate carries
the accepted answer in `evidence.turn` so a fresh checkout can repeat the conversion from
the retired original. The journal and reply files are temporary inputs. Approval, proof
and retirement stay separate. Only the adjacent `*.sej.json` and the unchanged JavaScript
moved to `retirement/` belong in a migration.

To check this path without preparing a file, run the single exported-function case. It
uses the console's calls to `experience-fill.js`, supplies a new answer and repeats the
conversion from the answer kept in the candidate.

```sh
node --import ./tools/frontend-kernel/register.mjs --test --test-name-pattern="agent generation" tools/frontend-kernel/writing/qualify.mjs
```

### Verify model runs

For a retired file, use [model.mjs](../../tools/frontend-kernel/writing/model.mjs).
These commands read retained staging outputs and regenerate the SEJ in memory. They
require the CLI's session and leave the checkout unchanged. Pin the writing revision
when replaying an older exported-function conversion.

```sh
node --import ./tools/frontend-kernel/register.mjs tools/frontend-kernel/writing/model.mjs verify circuit/playback-clock.js --outline-only 97591a6b-99d3-e011-0714-28d7b090a249 dd8b6e01-944d-09b5-b7fb-197404f3ccf1
node --import ./tools/frontend-kernel/register.mjs tools/frontend-kernel/writing/model.mjs verify circuit/experience-fill.js --outline-only --revision 22 7b95c76f-3d97-7fae-795c-9848d04526d1 e9f6526d-1669-0f94-e0a2-d666a2eaa2a6 97f09b55-b589-a593-48e6-65e6547f00c4
```

Both conversations were asked before the model read a source's lines, so `--outline-only` replays them as they
were asked. Leave it out for any later one.

The clock uses its established names and types. The model supplies fresh spec sentences.
The reader keeps the established crash checks local. The exported-function path starts
with the bare writing and checks the completed spec against the caller observations.
The published command reads `modelRequest.interaction.messages` directly from the admission
input. Each question is bound to the original digest, rule revision, messages and prior runs.
Only accepted words can appear in a later question. Invalid JSON sends back `contract`.

### Give a converted file its specs

[specs.mjs](../../tools/frontend-kernel/writing/specs.mjs) writes each source's feature spec for a file that is
already converted. Do this only when the person has asked for model work.

```sh
node --import ./tools/frontend-kernel/register.mjs tools/frontend-kernel/writing/specs.mjs ask <inventory-id>
node --import ./tools/frontend-kernel/register.mjs tools/frontend-kernel/writing/specs.mjs verify <inventory-id>
node --import ./tools/frontend-kernel/register.mjs tools/frontend-kernel/writing/specs.mjs install <inventory-id>
node --import ./tools/frontend-kernel/register.mjs tools/frontend-kernel/migrate.mjs prove <inventory-id>
node --import ./tools/frontend-kernel/register.mjs tools/frontend-kernel/writing/specs.mjs seal <inventory-id>
```

1. `ask` continues until two replies agree and writes a candidate. It keeps the run IDs under ignored
   `artifacts/frontend-kernel/specs/`, so running it again resumes and pays for nothing twice.
2. Read every sentence beside the original, and each scenario beside the recorded runs that prove it. The checks
   hold a spec's structure to its source. They can't tell whether a sentence is true. A scenario that tells one
   case as if it always happened is the commonest fault.
   Where one is wrong, don't rewrite it. Say what is wrong with `review <inventory-id> <source> <words>` and ask
   again. The note goes out with the question and stays with the runs.
3. `verify` replays the kept runs and admits none.
4. `install`, `prove` and `seal` put the document in place, run it through both clients and write the receipt.

A file whose inputs are typed keeps its executable and its approval, because a spec is no part of a writing's
digest. A file that isn't is written again at the latest rules and runs its retained calls on both sides again.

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

### Conversion and learning

The [conversion feature](schema-conversion.feature) separates portable rules from application
bindings. Keep filenames, imported symbols, project preferences and examples out of the schema.
The catalogue supplies the specific import, export and receiver. The reader resolves the import
against the measured files and checks the named export. A filename alone establishes nothing.

The reader compiler projects `$defs.conversion.const` into the selected mapping. The client
requests that revision and checks the canonical profile digest returned in each decision.
Use `source` to check expression grammar. Use `repair` with the measured children and the
declared binding to check the provider and ordered calls. The frontend kernel then replays
the operation to check its arguments, receivers and successful result. Only the covered
statements can earn credit. A remaining gap keeps the file incomplete. A whole-file lesson
requires a successful fixture for every circuit and the same measured source before and after.

Run the [corpus tests](../../tools/frontend-kernel/writing/schema-conversion.test.mjs)
when changing the profile. Change one constraint with the same input, then change the binding
with the same schema. Both directions matter. Confirm the previous reader still reproduces
its pinned program. Qualify the new mapping and its catalogue fixtures before activation.

### Regenerate and validate

The root file is generated from the shared source, writing and manifest contracts plus the
operator signatures and module rules in the [schema builder](../../tools/frontend-kernel/build-sej-schema.mjs).
When those contracts change, regenerate the schema and check it against the operator catalogues
and installed files.

```sh
node tools/frontend-kernel/build-sej-schema.mjs
node --test tools/frontend-kernel/validate-sej.test.mjs
node tools/frontend-kernel/validate-sej.mjs
```
