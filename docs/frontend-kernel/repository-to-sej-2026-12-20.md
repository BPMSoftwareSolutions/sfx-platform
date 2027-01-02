# Request: run a repository through the frontend kernel, live, without a build step

Dated record, 2026-12-20. **Open: three items wait for the owner.** The
[product contract](../sla/product-contract.md#architecture-components-and-vocabulary) governs through its row
*Frontend kernel*, and the [authoring SLA](../sla/authoring-sla.md) governs authoring. This record describes
what was true on its date. It grants no authority to run, publish, activate or deploy anything.

## The request

The owner asked, on 2026-12-20:

> Do we have the ability (or can we implement the ability) to take a small repo like
> BPMSoftwaresolutions/tiny-svg-editor, transform it's node code to SEJ, and run it through the frontend-kernel
> live and operate it without a "build" step?

After the first assessment, the owner asked to close the gaps it found.

**What success looks like.** A person opens a coding agent project holding the repository and a page that uses
it, and presses **Run**. The reader writes SEJ for every file, TypeScript included, with no holes. The preview
runs that revision on `node-page`. Pressing the page's controls changes the drawing exactly as the original
code would, and the board shows which circuit each press ran. No `tsc`, bundle or `dist/` is involved, and no
line of the project's code runs.

**What would disprove it.** Any of these:

- a TypeScript file refused or left with holes;
- a difference from the original beyond a declared exclusion;
- a fixture that ends anywhere but the circuit's declared success;
- any effect of the project's code reaching the app's origin, storage or session.

## The repository

[BPMSoftwareSolutions/tiny-svg-editor](https://github.com/BPMSoftwareSolutions/tiny-svg-editor) at
`fe49bb40c12d551e304fd48560f25be55365f81c`. One source file, `src/index.ts` (1,222 bytes), exports two DOM
helpers:

- `setAttrs(target, attrs)` sets each attribute on an SVG element. The target is a CSS selector or an element.
- `translate(target, x, y)` appends `translate(x, y)` to the element's `transform` attribute.

Both return `false` when the selector finds nothing. The repository tests them with Vitest in jsdom and builds
`dist/` with `tsc`. The code is browser TypeScript, not Node code. That suits `node-page`, the kernel's browser
profile.

## What was established

All of this ran locally on 2026-12-20, against this checkout's reader program, which the catalogue's
`parse-frontend-syntax` runs. Staging generation 83 served the same reader, revision 39, according to the
[parser check of December 16](README.md#parser-check-on-december-16-2026). Staging was not read again on
2026-12-20, because the CLI session had expired. Nothing ran in the signed-in app or the desktop, and no fixture
was run.

| Check | Result |
| --- | --- |
| `src/index.ts` read as it stands | `REFUSED`, `INVALID_SYNTAX`. The parser is Acorn 8.19.2, which parses JavaScript only. |
| The same file with its types erased by Node 24's `module.stripTypeScriptTypes`, which keeps every line and column | `WRITTEN` by `node-module-mappings.v1` revision 39: 5 sources, 0 holes. `setAttrs` and `translate` became ports, and every DOM call is a step on the `embody` host. |
| That SEJ against the original in Chromium, through the page adapter ([`kernel/js/controller.js`](../../live-circuit/circuit/kernel/js/controller.js), whole module) | 11 cases: the repository's 4 Vitest cases and 7 boundary cases. 10 were the same in return value, attributes and thrown error. 1 differed (below). |
| An entry written as a class whose `draw(root)` builds the page, read as a project | 8 holes in the entry and the library: `createElementNS`, `setAttribute` with a computed name, `getAttribute`, `append`, `push` on a kept list, and `document`. |
| An entry written as a page script, the way the repository's README uses the library, read as a whole module | `WRITTEN`, 0 holes. It has one initializer and two click callbacks, and binds `setAttrs` and `translate` from `src/index.js` by digest. |
| The same page script read as a project | A hole on every line that touches the page, and no ports. The project reading is the view model, which cannot hold a page script. |

The one difference is `setAttrs(el, { onclick: 'x()' })`. The original sets the attribute. The SEJ is refused
with `Unresolved method setAttribute`, because the page adapter never makes code from text. That is a deliberate
boundary, so it is recorded as an exclusion and not repaired.

The boundary cases were:

- a boolean and a number value;
- an existing whitespace-only `transform`;
- an existing `scale(2)` transform kept;
- an empty attribute list;
- the listener attribute above;
- an invalid selector, which throws the same `SyntaxError` on both sides;
- a `null` target.

The page script used as the project's entry:

```js
// One shape and two controls, wired to the library the way its README uses it: by selector.
import { setAttrs, translate } from './index.js';

const NS = 'http://www.w3.org/2000/svg';
const svg = document.createElementNS(NS, 'svg');
setAttrs(svg, { width: 240, height: 160 });
const rect = document.createElementNS(NS, 'rect');
setAttrs(rect, { id: 'shape', x: 20, y: 20, width: 60, height: 40, fill: 'steelblue' });
svg.append(rect);

const red = document.createElement('button');
red.textContent = 'Paint it red';
red.addEventListener('click', () => setAttrs('#shape', { fill: 'red' }));

const right = document.createElement('button');
right.textContent = 'Move right';
right.addEventListener('click', () => translate('#shape', 20, 0));

document.body.append(svg, red, right);
```

So, on 2026-12-20, a JavaScript version of the repository converts and runs equivalently. The rest is missing:
reading TypeScript, a safe place to operate the result, and the proof.

## The three gaps

1. **Reading TypeScript.** The reader needs a TypeScript parser and a rules revision, 40, released through the
   API catalogue.
2. **A place to operate a page project live.** The Project IDE (`/circuit/agent?frontend=project`) has no way
   to do this:
   - It opens only `.js` and `.mjs` files.
   - It asks only for a project reading.
   - Its preview (`kernel/js/preview.js`, removed December 29) draws view trees
     with every provider answered by a fixture. It never loads the page adapter.
3. **Proof.** For the repository's files this needs:
   - fixtures reaching every outcome through the kernel, on both `fixtureRun` and `fixtureRunOf`;
   - parity with the original in both clients;
   - the `onclick` exclusion recorded.

## What stopped the work

### 1. The TypeScript parser plugin is not an admitted dependency yet

Writing the rules that erase types needs the syntax tree the parser plugin produces. Every check of revision 40
also executes the reader program, with the plugin inside it. So nothing of revision 40 can be qualified until the
plugin is admitted. On 2026-12-20 the work stopped before the plugin was run.

Admitting a library into the reader adds third-party code to the estate's parser provider, and *a library is a
dependency the estate declares* ([AGENTS.md](../../AGENTS.md)). The owner decides whether to admit it. Once it is
admitted, revision 40 is qualified with this repository's own checks, the same way from any harness.

The proposed dependency:

| Field | Value |
| --- | --- |
| Package | `@sveltejs/acorn-typescript` 1.0.13, MIT, published 2026-08-13; maintained by the Svelte team, which uses it in Svelte |
| Archive | `https://registry.npmjs.org/@sveltejs/acorn-typescript/-/acorn-typescript-1.0.13.tgz` |
| Archive bytes and SHA-256 | 45,155; `sha256:46fee4ac973bd1b8ea7b520ef7e1f1af93eee80eed593adeaaee021ab33a8018` |
| Integrity | `sha512-wgKggnhZVL9Bfx1OaKKTrYY9BFRk6C8UAkQNUcIv1+llzYrIqy+RZm5HPKzn0NpEBvTVhTqB4kQyllZywsRBRQ==`, equal to the npm registry's |
| Member | `package/index.js`: 215,278 bytes; `sha256:e27fb4b6946cc74cc6f32d6c43f8d082ebc198cd8a2ef3ccc40101fded57044e` |
| Peer | `acorn ^8.9.0`. The pinned Acorn 8.19.2 archive was fetched again and matched `acorn-v1`. |
| What the member holds | One `import * as acornNamespace from "acorn";` line and one `export { tsPlugin };` block. No `eval` and no `Function`. Its only `import(` appears in two error messages, at lines 3760 and 3903. |

The alternative is `acorn-typescript` 1.4.13. It ships minified CommonJS with one `require("acorn")`, and was
last published on 2024-01-03. Node's own type stripper can't be used inside the reader: the reader's sandbox
disables WebAssembly, which that stripper needs.

### 2. The live preview needs isolation that both clients refuse today

This is an engineering finding. The page adapter was built to qualify the console's own, trusted files:

- In whole-module mode it reads any field (`if (whole) return receiver[name]`).
- It calls any method except a short unsafe list, `eval`, `Function`, timers given text and `on…` attributes.
  `fetch` is not on that list.
- Today's preview frame is sandboxed with `allow-scripts allow-same-origin`
  ([`agent/js/page.js`](../../live-circuit/circuit/retirement/agent/js/page.js), `placePreview`).

So a project's page, run through the adapter in that frame, could reach `window.parent`, the person's storage,
and the API with the person's session. A project's code is not trusted the way the console's own files are.

It needs an opaque-origin frame (`allow-scripts` only) with a strict content policy. The console already does
this for generated pages ([`generated-page.js`](../../live-circuit/circuit/generated-page.js)). But a module
script loaded into an opaque-origin frame is a cross-site request without the session, and both clients refuse
those. The desktop transport ([`desktop/src/server.mjs`](../../desktop/src/server.mjs)) answers
`403 DESKTOP_SESSION_REQUIRED`. So the kernel can't load into such a frame without a deliberate exception.

| Option | What it is | Assessment |
| --- | --- | --- |
| **(a), recommended** | An opaque-origin preview frame with a strict content policy. The web server and the desktop transport each serve a fixed list of the kernel's static module files to it, with no session and no data. | Keeps the real DOM and full fidelity. The desktop part goes through native qualification and signature verification before its release. |
| (b) | Keep today's frame, and block known escapes in the adapter for project pages. | Not recommended. A list of escapes misses paths like `document.defaultView.parent`. |
| (c) | Defer the live preview. Prove page projects with Chromium parity and fixture tests only. | Safe, but the person can't operate the page in the app. |

The preview will also need the adapter's registry, which names the admitted globals, constructors, methods
and unsafe names. Clients don't carry it today: it lives in the reader's mapping
([`writing/modules.json`](writing/modules.json)).

### 3. The catalogue can't be read or released without the owner

The installed CLI answered `SESSION_EXPIRED`. Reading the active catalogue, preflighting the parser and
releasing revision 40 all need the owner to sign in with `sfx login`. Publishing and activating also need the
owner's press in the API catalogue page.

> That was the CLI's session on 20 December. Ask for that sign-in only when `sfx-api whoami` says there is no session.
> [Calling a capability needs no endpoint](../sla/product-contract.md#calling-a-capability-needs-no-endpoint).

## The plan, once decided

### Reader revision 40: TypeScript, read the way Node strips it

1. Pin the plugin as an artifact of `frontend-parser-v1`, beside Acorn. Check its archive and member digests
   when the parser declaration is built ([`parser/declaration.mjs`](../../tools/frontend-kernel/parser/declaration.mjs)).
   Adapt the member to the sandbox's classic script with two checked, exact replacements:
   - the `acorn` import becomes the bundle's own Acorn;
   - the `export` block becomes a global.

   Then assert that its only two `import(` occurrences are the two known messages.
2. Add `reading/types.js`, which erases types from the tree:
   - Annotations, type-only declarations, type-only imports and exports, overloads, `declare` forms, `as`,
     `satisfies`, `!` and type arguments are removed.
   - Positions stay those of the `.ts` file, so line credit needs no mapping.
   - Syntax Node can't strip (`enum`, `namespace`, constructor parameter properties, decorators) stays in the
     tree, and the reader reports it as a hole.
3. Parse at the three sites where the reader parses: [`parser/answer.js`](parser/answer.js),
   [`writing/imports.js`](writing/imports.js) and [`writing/links.js`](writing/links.js). Only a request written
   at revision 40 or later parses TypeScript, so earlier revisions still reproduce exactly.
4. Resolve imports the TypeScript way. An import of `./index.js` reaches `index.ts` when only the `.ts` file is
   attached, and an import with no extension reaches `.ts`.
5. Make the conversion profile in [`.sej.schema.json`](../../.sej.schema.json) revision 40, with a TypeScript
   policy:
   - Keep revision 39 as `conversion39`.
   - Add 40 to `decision.revision`.
   - Let `contract.js` `forRevision` find any retained profile, so both clients accept revision 39 and revision
     40 before the catalogue switches.
   - Rename revision 39's profile reference in `writing/modules.json` to `conversion39`. Its content is
     unchanged.
6. Qualify it against an independent reference, Node's own type stripping:
   - The SEJ a `.ts` file reads into must equal the SEJ of Node's stripped output read as JavaScript, apart from
     the quoted source text.
   - Syntax Node refuses (`ERR_UNSUPPORTED_TYPESCRIPT_SYNTAX`) must leave a hole, never a complete writing.
   - Every JavaScript reading stays the same apart from its revision number.
   - tiny-svg-editor's parity holds in Chromium, read straight from `src/index.ts`.
7. Release it in the [guide's order](../implementation-skills/frontend-kernel/README.md#catalogue-preparation-and-admission):
   - Revise the provider first, so its guard admits both programs.
   - Revise `parse-frontend-syntax`'s steps with its cases.
   - Publish.
   - Activate.
   - Read back the selection.

### Page projects in the IDE

1. A project's `project.json` declares that its entry is a page. The proposed member is `page: true`.
2. The IDE opens `.ts` and `.mts` files, and sends them to the reader.
3. **Run** reads the entry whole, and each module its bindings name. That is one `parse-frontend-syntax` run per
   file, using today's request contract. The answers are kept by the draft's digest.
4. The preview runs the revision through the page adapter in the frame chosen under option (a), (b) or (c).
   The adapter reports each port's run (`observe`). The pane draws it as the way a press went, and the board is
   lit on the circuit it ran.
5. The client carries the adapter's registry, pinned to the rules revision, and a test holds it equal to the
   reader's.

### Proof

The comparison above becomes a repository test. The repository's four cases and the boundary cases run on the
original and on the SEJ in Chromium, and every circuit's fixture is worked out from its structure and runs
through both runners. Both clients exercise the project in the IDE. The register's
[F7](../integration-status.md#f7--gap--a-repository-read-into-sej-and-run-live) tracks it.

## Decisions requested of the owner

1. **The dependency.** Admit `@sveltejs/acorn-typescript` 1.0.13 into the reader, pinned to the digests above.
   Qualifying revision 40 runs it inside the reader's sandbox. The alternatives are `acorn-typescript` 1.4.13, or
   no TypeScript, in which case projects must be JavaScript.
2. **The preview's isolation.** Choose (a), (b) or (c) above. (a) is recommended.
3. **The catalogue.** Sign the CLI in to staging, and press Publish and Activate in the API catalogue page when
   the candidate is ready.
