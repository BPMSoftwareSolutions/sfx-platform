# Request: what the frontend kernel needs

Dated record, 2026-12-12. The [product contract](sla/product-contract.md#architecture-components-and-vocabulary) governs
delivery, through its row *Frontend kernel*. A need the catalogue meets is made from the API catalogue page, in its
Consumers view, with the Frontend kernel as a consumer (`api-catalogue/data/consumers/frontend-kernel.json`). The API
host remains stable.

The frontend kernel is built from the frontend kernel design, adopted on 2026-12-12. See [the guide](implementation-skills/frontend-kernel/README.md)
and [the record](frontend-kernel/README.md). The owner, 2026-12-12: "The mechanics in node code can be easily extracted so
that we rely on the model for very little inference."

## The frontend kernel is not the SDA kernel

The frontend kernel, `node-page`, belongs to the SFX platform. It runs in the page, in the browser and in the desktop
app, and it runs only the console's own converted files. It is not the runtime kernel. Nothing here runs on the SDA
kernel, asks anything of it or changes it.

`node-page` takes its design from the SDA kernel's Node law. It runs one evaluator, `sej/js/sej.js`, which already
answers the vectors of `sej/data/sej-vectors.json` as the SDA Node evaluator does. Each provider is resolved by
profile, entry and digest, and its request and answer are held to their contracts. Fixtures resolve through a kernel,
with only the providers' answers mocked. `node-page` adds three things the browser needs: a loop of one event at a
time, host providers, and the page's state.

## Where each need lands

| Need | What | Lands in | Made as |
|---|---|---|---|
| `read-by-rule` | Mechanics detected by rule, each SEJ form written by its rule, every form traced | The estate's `node-syntax-mappings` and the catalogue's `read-code-into-circuit` | From the Consumers view: a forward revision of the authority (the coding agent's `reading-profiles`), and a revision of `read-code-into-circuit` |
| `frontend-kernel` | `node-page`: SEJ run in the page by the Node law | sfx-platform (`kernel/js/kernel.js`) | Built here, held by its vectors (below) |
| `host-providers` | Thirteen host providers, each with its request and answer contract | sfx-platform (`kernel/js/hosts.js`, `kernel/data/kernel.json`) | Embody, clock and timer now; each of the others with the first use case that calls it |
| `frontend-operators` | `entries` and `json-text` | sfx-platform (`kernel/js/operators.js`) | Registered with `sej/js/sej.js`, held by its vectors (below) |
| `sej-fraction` | Floating arithmetic, slices and iteration | The coding agent's declared operators (`agent/js/operators.js`) | Already registered with `sej/js/sej.js`; held by its vectors (below) |
| `kernel-manifest` | The kernel's manifest | sfx-platform (`kernel/manifest.json`, `kernel/js/boot.js`) | Built here |
| `parity-check` | Parity as a check | sfx-platform (`tools/frontend-kernel/parity.mjs`) | Built here. The conversation uses the coding agent's `run-application-on-examples` once it is served |
| `view-contract` | The view tree's contract | sfx-platform (`kernel/contracts/view.schema.json`) | Built here |

Only `read-by-rule` is asked of another owner. Everything else is sfx-platform's to build.

## `read-by-rule`, for the catalogue and the estate

The estate's Node mapping authority gains, as a forward revision:

- **One mapping per detection rule**, which holds:
  - **The node types it matches, and what each node must hold.** That is one or more of:
    - an operator;
    - a callee by dotted name or method;
    - a constructor;
    - a member;
    - the kind of a right side;
    - a first argument;
    - a consequent;
    - what a test holds;
    - what a change targets;
    - what it is inside or within;
    - whether it stands as a statement;
    - an import it calls;
    - a function it recalls;
    - a parameter it calls.
  - **The mechanic or effect it finds.**
  - **The SEJ form it writes:** operators, a host provider, a step's `when`, a failure outcome, a view field, a commit
    or an out port.
- **One mapping per plain kind:** the node kinds read directly as SEJ when no rule matched, and the operators each kind
  is read as.
- **Writing rules** in order, each with its revisions, match a node and write a template or directive. The
  boundary maps classes to machines, drawings to views and each callback to an out port. Calls on the instance
  run in place. Revision 2 preserves member order with `entries`. Revision 3 uses fraction arithmetic.
- **The model's share,** as the authority's typed questions:
  - outcome names, input types and readings of holes listed by the writer;
  - the spec's sentences;
  - a failure the code met only by crashing, with the check that reaches it.

`read-code-into-circuit` answers with:

- each derived element, with its node, type, span, mechanic or effect, rule and form, under the parser's and the
  authority's revisions;
- each inferred element, as its typed question;
- for each SEJ source a conversion writes, every form traced to the rule that wrote it, else to the plain kind, else to
  the model.

**Its fixtures** are the design's reading of 20 JavaScript files, each at its digest with every detection. They are
kept in `docs/frontend-kernel/design/scenes.json.gz`, under `reading`. Compare `written` as well, including each revision’s sources by canonical digest without the spec, boundary, holes and form credits with rule revision, line and part. Navigation runs at 1, 2 and 3 and the clock at 2 and 3. The revision is active only when it answers
every one exactly. Across the 20 files that is 52,184 nodes:

- 6,121 detections;
- 46,168 nodes read plainly;
- three nodes left to the model: an import attribute, `import.meta` and a dynamic import.

## Vectors for what sfx-platform builds

Each vector is data that `kernel/kernel.test.mjs` evaluates with `sej/js/sej.js`, with both operator sets registered.
The test types no expected answer. Each answer must equal JavaScript's own answer for the same input, and a refusal
must carry its code.

**`frontend-kernel`:**
- `sej.js` answers every vector of `sej/data/sej-vectors.json` with the frontend operators registered, exactly as it
  does without them.
- Over the modules' kept examples:
  - one event runs at a time;
  - a failure outcome commits nothing;
  - the ports a run raised run before any event waiting outside;
  - every host call is resolved by its profile (`node-page/<host>`), entry and digest, with its request and answer held
    to its contracts.

**`frontend-operators`:**

| Operator | Given | Answers as |
|---|---|---|
| `entries` | `{ "b": 1, "a": 2 }` | `Object.entries`, as `{key, value}` in the order written: `b` before `a` |
| `entries` | `["x", "y"]` | `Object.entries`: keys `"0"` and `"1"` |
| `entries` | `{}` | `[]` |
| `entries` | `"text"`, `null`, `3` | refused `OPERAND_NOT_OBJECT` |
| `json-text` | `{ "a": [1, 2] }`, indent `2` | `JSON.stringify(value, null, 2)` |
| `json-text` | `{ "a": 1 }`, indent `0` | `JSON.stringify(value, null, 0)` |
| `json-text` | a value, indent `-1`, `1.5` or `11` | refused `OPERAND_NOT_INDENT` |

**`sej-fraction`:**

| Operator | Given | Answers as |
|---|---|---|
| `fraction-add` | `0.1`, `0.2` | `0.1 + 0.2`, every digit kept |
| `fraction-subtract` | `1000.5`, `16.666` | `1000.5 - 16.666` |
| `fraction-multiply` | `16.666`, `1.5` | `16.666 * 1.5` |
| `fraction-divide` | `1`, `3` | `1 / 3` |
| `fraction-divide` | `1`, `0` | refused `DIVISION_BY_ZERO` |
| `fraction-add` | `"1"`, `2` | refused `OPERAND_NOT_NUMBER` |
| `max` | `2.5`, `2.25` | `Math.max(2.5, 2.25)` |
| `slice` | `[1, 2, 3, 4]`, from `1`, to `3` | `Array.prototype.slice` |
| `slice` | `"frame"`, from `2` | `String.prototype.slice` |
| `slice` | `3`, from `0` | refused `OPERAND_NOT_MEASURABLE` |
| `iterate` | initial `0`, while below `3`, add `1` | `3`, as the `while` loop that adds 1 until 3 answers |
