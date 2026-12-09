# Python source to capability specification

**Status:** proposal, 2026-11-08. Estate database work, carried out by OV3 under the
[authoring SLA](sla/authoring-sla.md). It is not current behavior until the estate declares and
qualifies these capabilities. [`docs/sla/`](sla/README.md) governs; where this document disagrees,
correct this document.

## Purpose

An owner submits Python source and receives a capability specification that an admitted
construction route can build. Nobody executes the source. The source becomes a typed observation,
System One makes the judgements the observation cannot settle, and a deterministic composer writes
the specification from both.

The authoring SLA's [Source into declarations](sla/authoring-sla.md#source-into-declarations) invariants
(SRC-01 to SRC-07) govern this pipeline, as they govern every reading of code in a conformant language. Imports and
calls derive the `DEPENDENCY`, provider and program. System One answers only the questions the source leaves open.

## Ownership

Everything here is estate work: the capabilities, their contracts, the parser dependency and its
port binding, the mapping authority, the System One questions and the composer. Each is an estate
declaration authored by OV3. Under the authoring SLA, adding a provider is estate work. This
proposal opens no sfx-api, kernel or consumer implementation work. sfx-platform only presents
published results.

## Precedent

The estate already turns C# into capabilities, and Python providers already exist. Copy them.

| Precedent | Identity | What it proves |
| --- | --- | --- |
| C# parser | `parse-csharp-source`, change `c6598e4c-b0be-46f8-8795-97c2609f85e3`, 2026-10-28 | A source parser is an estate `DEPENDENCY` (`tree-sitter-csharp` in `sidefx:dependencies`) bound to a port. The flat node list carries no meaning, and no source is executed. |
| C# observation | `observe-csharp-source`, change `4c776451-8fa7-4108-b16b-8e92ac3721a2` | A digest-bound syntax observation: methods, parameters, cells, effects and unresolved kinds. |
| C# reuse | `resolve-csharp-semantic-reuse`, change `27f0d2d9-3391-48d7-b692-37f9143cd495` | Each cell resolves to REUSE, RECONSTRUCT_CANDIDATE or SEMANTIC_GAP against mapping authorities. |
| C# realizations | `csharp-missing-positive-integer` (change `6b6646a7-5691-474d-a716-9d2f91c7a4a4`), `csharp-widest-vertical-path` (draft `7d836557-7ec6-4de5-ac22-779178765ef0`), `csharp-maximum-adjacent-gap` (draft `d39be3e0-7357-4917-98ea-935f225cdf28`) | Three source functions became installed capabilities. The parser declaration to the first realization took about 11 hours on 2026-10-28. |
| Python providers | `python-hashlib` over `DEPENDENCY` `cpython-hashlib-bounded-v1`; `python-base64`, `python-binascii`, `python-html`, `python-textwrap`; `read-python-library-sources` | CPython standard library modules are declared as bounded providers. |

## Pipeline

| Stage | Capability | Output contract | Copies |
| --- | --- | --- | --- |
| 1. Parse | `parse-python-source` | `python-syntax-tree.v1` | `parse-csharp-source` |
| 2. Observe | `observe-python-source` | `python-source-observation.v1` | `observe-csharp-source` |
| 3. Resolve reuse | `resolve-python-semantic-reuse` | `python-reuse-assessment.v1` | `resolve-csharp-semantic-reuse` |
| 4. Judge and compose | `compose-capability-spec-from-python` | `python-capability-spec.v1` | New |
| 5. Build | The admitted route that stage 4 selects | Draft, flight plan and build receipts | Existing routes |

### Stage 1: parse

- Input `python-parse-request.v1`: `source`, 1 to 200,000 characters, and an optional `sourceDigest`.
- Output `python-syntax-tree.v1` `PARSED`, with the parser, the grammar or language version,
  `hasError` and `nodes`. Each node carries its index, parent, type, field, named flag, start, end
  and leaf text. This is the same flat shape as `csharp-syntax-tree.v1`, so the stage 2 and stage 3
  statements can be copied rather than rewritten.
- Provider: a new estate `DEPENDENCY` and provider profile, declared in the language that runs it.
  Both candidates use conformant kernel languages: `tree-sitter-python` is Node, and CPython `ast`,
  projected into the same node list, is Python. Stage 1 chose CPython `ast`. Declare its profile in
  Python rather than as a C# program that starts `python3` (see the product contract's language rule).
- A syntax error returns `hasError: true`, not a failure.

### Stage 2: observe

Input `{sourceDigest}`. The source is read with `read-retained-artifact`, bound to its digest,
parsed and derived. The output is `python-source-observation.v1`: `OBSERVED`, `NOT_OBSERVED` or
`FAILED`, and it records only what the syntax shows:

- **Binding:** the source digest, byte length and parse summary.
- **Imports:** module and names, each classed as standard library, third party or local.
- **Functions and methods:** qualified name, parameters with kind, annotation and default, return
  annotation, docstring, decorators, `async` and line span.
- **Typed shapes:** classes with bases and annotated fields, including dataclasses, `TypedDict`,
  `NamedTuple`, enums and pydantic models.
- **Cells per function:** normalized signatures of calls, constructions, operators, assignments,
  attribute and subscript reads, comprehensions, loops, branches, returns, raises, yields and
  context managers.
- **Caller-visible effects:** file and network I/O, subprocesses, environment reads, global or
  nonlocal writes, argument mutation, randomness and the clock.
- **Entry points:** `if __name__ == "__main__"` blocks and argparse, click or typer definitions.
- **Examples:** doctests, `assert` statements and `test_*` functions with literal inputs and outputs.
- **Unresolved kinds, with counts:** missing annotations, `*args` and `**kwargs`, `eval`, `exec` and
  `compile`, dynamic `getattr` and `setattr`, star imports, monkey-patching, metaclasses and reflection.

### Stage 3: resolve reuse

Input `{sourceDigest}`. The output is `python-reuse-assessment.v1`: `ASSESSED`, `NOT_ASSESSED`
or `FAILED`. Cells resolve against a new mapping authority, `python-source-mechanic-mappings.v1`,
and the existing `semantic-value-mechanics.v1`. The dispositions are REUSE, RECONSTRUCT_CANDIDATE
and SEMANTIC_GAP, each with reason, coverage and effects. Standard library calls also resolve
against admitted `python-*` capabilities, so `hashlib.sha256` resolves to REUSE of `python-hashlib`.

### Stage 4: judge and compose

Input `python-spec-request.v1`: `sourceDigest`, `capabilityId`, `ownerPrincipalId` and an optional
`operation`. The stage:

1. Reads the observation and the reuse assessment.
2. Generates typed questions from them.
3. Calls `ask-system-one` in bounded batches, as described below.
4. Retains the answers before using them.
5. Composes the specification deterministically and retains it as an artifact.

The output is `python-capability-spec.v1`: `COMPOSED`, `NEEDS_OWNER` or `FAILED`. It carries the
specification Markdown and its digest, the selected route, the answers with probabilities, the open
questions, the observation and assessment digests, and the System One run identities, model and
token usage.

System One returns typed answers, not prose. Questions use the forms the estate already sends:
`{"type":"choice","instructions":…,"criteria":{option: description}}` and
`{"type":"noul","instructions":statement}`.

| Question | Type | Criteria |
| --- | --- | --- |
| `operation` | choice | One option per observed public function, described by its signature and first docstring line |
| `route` | choice | In the SLA's order: `reuse_existing` (every obligation REUSE or bound to an admitted capability), `promote_procedure` (an installed procedure supplies it), `compose_existing` (existing capabilities in sequence), `author_missing` (a genuine missing variation) |
| `realization` | choice, only for `author_missing` | `sql_reexpression` (pure analytical logic over values, one read-only procedure, fits `draft-capability-from-spec`); `python_provider_operation` (needs CPython semantics or libraries: declare a provider operation in the `python-*` pattern); `semantic_gap` (unresolved kinds prevent a faithful capability) |
| `effects` | choice | `pure`, `reads`, `writes`, `external` |
| `param_<name>_is_input` | noul | "Parameter `<name>` is caller-supplied input, not configuration or a credential." |
| `unresolved_<kind>_matters` | noul | "`<kind>` changes the operation's result for some admissible input." |
| `example_<n>_accepts` | noul | "Example `<n>` is an acceptance example for the selected operation." |

The composer states a choice as fact only at confidence 0.8 or higher. Anything lower, any
unresolved kind judged to matter and any unannotated parameter becomes an open question for the
drafter. There is no default route. A System One answer cannot expand authority or alter acceptance
criteria.

Batch the state at about 30 KB per call, one function per batch when the source is large. On
2026-11-07, six batches of 12 to 30 KB used 5,563 to 12,321 input tokens each and all answered.

The specification follows the shape that drafted to `COMPILED` for `verify-hosted-execution-receipt`
(draft `d1804a19-e110-4937-9a01-faf11d5f7269`):

- **Purpose:** the source digest and the selected operation.
- **Input:** derived from parameters and annotations, using the type mapping below.
- **Output:** derived from the return annotation and the observed returns.
- **Rules, in order:** derived from guards, branches and raises, each with a refusal code.
- **Examples:** derived from doctests and asserts.
- **Open questions, then out of scope:** effects that are not admitted and unresolved kinds.

| Python | Contract type |
| --- | --- |
| `int`, `float`, `str`, `bool`, `None` | `integer`, `number`, `string`, `boolean`, `null` |
| `list[T]`, `tuple[...]`, `set[T]` | `array` with typed items; `uniqueItems` for `set` |
| `dict[str, T]` | `object` with typed `additionalProperties` |
| `Optional[T]`, `T \| None` | `T` or `null` |
| `Literal[...]`, `Enum` | `enum` |
| dataclass, `TypedDict`, `NamedTuple`, pydantic model | `object` with required fields from non-default members |
| no annotation | Open question; never inferred silently |

### Stage 5: build

The selected route uses existing estate capabilities, in the SLA's order:

- `reuse_existing` binds the admitted revision.
- `promote_procedure` uses `promote-stored-procedure-capability`.
- `compose_existing` declares a `CAPABILITY_WORKFLOW`.
- `author_missing` with `sql_reexpression` goes through `draft-capability-from-spec`, then
  `plan-capability-flight`: a build flight, then a first-call flight.
- `author_missing` with `python_provider_operation` declares the dependency through
  `model-declare-semantic-object`. It then compiles with `compile-capability-dsl` and declares
  through `apply-declared-change` as a `capability-from-dsl` change.

The owner approves exact revisions, and OV3 flies the approved plans.

## Safety

- The source is data. No stage imports, installs or executes it. Parsing is bounded to 200,000
  characters and bound to the source digest.
- Third-party imports are neither installed nor run. They resolve as reuse or as a retained
  missing-provider obligation.

## Qualification

Each stage needs build closure and a first call with its retained proof input. Declared,
available and fulfilled remain distinct predicates. The proofs:

1. **Parse:** a fixed sample returns `PARSED` with `hasError: false` and expected node types at
   known spans. A sample with a syntax error returns `hasError: true`.
2. **Observe:** a sample with a typed function, a doctest, a file write and `eval` reports each in
   its section.
3. **Resolve reuse:** `hashlib.sha256(...)` resolves to REUSE of `python-hashlib`.
4. **End to end:** the owner's attached source, artifact `edb26348-2751-40d1-8443-534ce75076f4`, gives
   a composed specification. That specification builds through its route, and the first call
   reproduces the source's own doctest and assert results.

## Delivery

OV3 receives one request per stage, in order, with this document attached. Progress lives in a
managed-conversation checkpoint and in the estate's retained receipts, not in this document. Under
the SLA, completed stages stay completed when a later stage fails.

### Build flight mechanics

Verified on 2026-11-08 while building stage 1:

- **Plan format.** `record-flight-plan` takes `stepsJson` as a JSON array; the identity store
  rejects anything else. The first element is the header `{stepId: "plan-header", contractId:
  "estate-flight-plan.v1", promiseId, flightType, workClass, unknowns}`. Each step carries
  `stepId`, `capabilityId`, `historicalBasis`, `input`, `obligationIds` and `expect {path, equals}`.
  `analysis.capability_flight_plan_prepare` is the reference for the build-step inputs.
- **Promise.** A promise is a `flight-promise.v1` document retained through `apply-declared-change`
  as a `content-artifact-change`, with artifact kind `flight-promise:<promiseId>`. Without it the
  review returns `PROMISE_NOT_FOUND`.
- **One plan per agent.** Plans are stored per principal and agent, and recording replaces that
  agent's current plan. Give each build its own agent ID.
- **Build first, then first call.** A first call of a capability that the same plan declares
  returns `STEP_CAPABILITY_UNKNOWN`. Plan the first call as a separate flight after the build.
- **Writer inputs.** `model-declare-semantic-object` takes `object_kind`, `namespace_id`,
  `declared_id` and `semantics_json`, the semantics object as JSON text. It reports `$.status`.
- **OV3 and large payloads.** OV3 authored and compiled the DSL, but it can't carry multi-kilobyte
  payloads between turns. Its recorded steps held placeholders where the dependency definition and
  DSL source belonged. Assemble those steps mechanically from OV3's authored, compiled text.

- **Provider wiring.** A provider-backed capability needs five estate declarations, in order. All five are
  estate database declarations; `cpython-hashlib-bounded-v1` is the reference.
  1. A `DEPENDENCY` in `sidefx:dependencies` that holds the process program.
  2. A platform capability `<dependency>-port.v1` in `sidefx:platform-capabilities`, declared through
     `model-declare-platform-capability`. Its `implementationRef` names the dependency, so a port runs only the
     dependency it names. The capability's own binding config does not change that.
  3. A `PROVIDER` in `sidefx:providers`, declared through `model-declare-provider-identity`. Its profile's
     `profileDigest` is the SHA-256 of the profile serialized without that field, in declaration key order.
  4. An overlay rule on `run-declared-graph-execute` (`sidefx:capability:run-declared-graph`), declared through
     `model-declare-port-overlay-rule`. It maps the port, as mechanic, to that profile and digest.
  5. The capability, declared from DSL that binds the port.
- **Declared language.** `tree-sitter-csharp` and the `cpython-*-bounded-v1` dependencies are C# provider
  programs that start an operating-system process, `node` or `python3`. The C# program declared for
  `tree-sitter-python` could not start `node` (first-call flight `be6a070c-780c-cb3b-a3af-bb1609e8f68f`).
  `parse-csharp-source`, which passed on 2026-10-28, now fails the same way (probe run
  `500d0529-52c5-6a56-ae7e-f7ca8fc9c53e`). That is a property of those declarations, not of the kernel:
  its conformant languages are Node, Python and C#, and the declaration selects one.
  `parse-csharp-source` passed on 2026-10-28 and now fails with "trying to start process 'node' … No such
  file or directory" (probe run `500d0529-52c5-6a56-ae7e-f7ca8fc9c53e`). Stage 1 therefore uses the CPython
  `ast` provider `cpython-ast-bounded-v1`, the alternative stage 1 already names.

Stage 1 status, 2026-11-08: all five declarations are in place, through flights whose promises closed:

| Flight | Promise | Result |
| --- | --- | --- |
| `e026d7c3-76f5-f363-b713-888b1b72bc94` | `cap-parse-python-source-build-r2` | Dependency `cpython-ast-bounded-v1` declared |
| Plan r16 | `cap-cpython-ast-port-r1` | Port `cpython-ast-bounded-v1-port.v1` declared |
| Plan r17 | `cap-parse-python-source-build-r3` | Capability declared; document `sha256:f2e9530ec27a6ed1aeb71f2ce3435f43c20494b33c10e0e509887865cb3796cf` |
| Plan r19 | `cap-cpython-ast-provider-r1` | Provider declared, with profile digest `sha256:4ba0c66fd30cdd29b547ac75f204ab22abd2bec9028b6cdbc2367bb60831e3bb`; overlay rule added |

The first call still returns `PROVIDER_BINDING_DIVERGENCE: 'cpython-ast-bounded-v1'`. The SDA scheduler raises
that when a bound provider profile is absent from the provider table the kernel was given. In the same session
`python-hashlib`, declared the same way on 2026-11-04, ran. The cause is not established. Next, declare the
parser's provider profile in Python, as the product contract's language rule requires, and repeat the first
call. If it still diverges, compare its provider declarations with `python-hashlib`'s.

## Evidence that shaped this design

These dated observations from 2026-11-07 and 2026-11-08 are supporting evidence only.

- **`ask-system-one` handles dense evidence when the state is bounded.** Over 790 engineering
  ledger changes from 2026-10-21 to 2026-11-07, it answered the same typed questions about six
  day-bounded batches. The runs are `ff225adb-9284-7c78-555d-a522dec17232`,
  `5de607e6-f1e7-f4a5-1fbc-c81de6c7be19`, `d24016d2-7fca-e65a-7a0f-f3c6079b3688`,
  `47b8f23c-94bb-7935-aaa4-56233126a35c`, `e8e3435b-3c84-fb2a-6fc3-55f20324ab2f` and
  `7b679701-04a1-0425-0ec6-689fb43b06bb`. Its choices agreed with deterministic counts except one,
  which overstated verification. Cross-check System One against counts where counts exist.
- **The passage selector is not an analyst.** `select-retained-evidence-with-system-one` returns
  one heading group of about 4 KB per question. In run `dac9769a-2c6d-7c34-793b-c60264920675`, four
  of five broad questions returned `REFUSED` or `NO_MATCH`.
- **Dense reads belong in System One state, not in OV3 turns.** OV3 truncates each turn's tool
  result to 600 characters (change `75dabb44-d6b1-4959-817a-fe9ecdef7506`, 2026-11-06). Run
  `1bcfbce9-33b7-512d-5501-ae84d0c86bf1` read 782 changes that way and ended `NO_PROGRESS`.
- **No Python route existed.** In run `715dd262-2cda-b67a-6abd-7413eeae14f8`, OV3 reported that no
  capability converts Python source. The nearest tools were the C# parsers and the specification
  drafter.
- **Rendered pages are retrievable by digest.** Run `98b3d2fb-f0ad-b360-51e7-85d2215761ca` rendered
  `content-registry-initiative.html` through `render-markdown-html-page`. Its bytes are read back
  with `read-retained-artifact` and content digest
  `sha256:d10a3af14e4b56e0c1aaed3f13d237059dacf9ff289df2423d1fcc4913847fc8`. The Markdown source
  digest from that run returned `NOT_FOUND`.
- **The ledger's flight evidence is partial.** Its `flight-step` evidence kind appears only on the
  2026-10-21 and 2026-10-22 backfill. Later flight-installed changes record as `writer`, so use
  `read-step-lineage` and `read-flight-closure` for flight provenance.
