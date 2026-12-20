# Running a page project

[Project feature](page-project.feature) · [Project contract](../../live-circuit/circuit/agent/frontend/contracts/project.schema.json)

A browser library needs a caller. For the tiny-svg-editor qualification the two
files are the [unchanged TypeScript source](https://github.com/BPMSoftwareSolutions/tiny-svg-editor/blob/fe49bb40c12d551e304fd48560f25be55365f81c/src/index.ts)
and a [page entry](../../tools/frontend-kernel/page/main.js) that draws a shape and calls the exports.
The entry is local to the project. Nothing is written to the library repository.

## Open and run

In Frontend kernel › Project, add the source folder and a project.json file
with the following settings. The entry imports the library as `./index.js`.

```json
{
  "id": "tiny-svg-editor",
  "entry": "src/main.js",
  "page": true,
  "examples": {}
}
```

Run circuit admits one reading for each module reachable through local bindings.
The entry is read first. All attachments carry their own byte digests. The page
checks each answer, its conversion policy and each import's digest and export.
It rejects gaps, unsupported effects, cycles and mixed reader revisions.
Opening a project reads edit lines only. An edit does not change the running
page. Run circuit starts a fresh frame for the selected revision.

Revision 40 recognizes erasable TypeScript with the pinned Acorn plugin.
Type annotations, assertions and type declarations have no runtime effect.
The reader keeps original source positions. It rejects syntax needing emitted
JavaScript, including enums, namespaces and parameter properties. A relative
specifier resolves to an exact project file first, then its TypeScript counterpart.
There is no package installation, TypeScript compiler, emitted JavaScript or
project build. Package resolution, type checking and arbitrary Node APIs are
outside this page profile.

The frame receives the ordered module writings, provider contracts and profiles.
It uses node-page to run the SEJ. Its only browser provider is the restricted
[page policy](../../live-circuit/circuit/kernel/js/page-policy.js).
It allows simple SVG geometry, paint, selectors, text and button clicks. It
rejects event attributes, navigation, HTML injection, network calls and
storage. An opaque sandbox and a private message port separate it from the
signed-in application. The IDE follows the outermost returned circuit to its
source. This trace identifies the callback. It does not establish parity.

## Reproduce the comparison

From this repository run the following commands with Node 24. The first
assembles a folder of original text under `artifacts/frontend-kernel/tiny-svg-editor`
after checking the pinned upstream digest. The second exercises the IDE,
including negative cases. The last prints a loopback address for a browser.

```sh
node --import ./tools/frontend-kernel/register.mjs tools/frontend-kernel/page/project.mjs
node --import ./tools/frontend-kernel/register.mjs --test tools/frontend-kernel/page/*.test.mjs
node --import ./tools/frontend-kernel/register.mjs tools/frontend-kernel/page/compare.mjs
```

The independent reference uses Node's built-in type stripping in the comparison
tool only. The SEJ side reads the original TypeScript. Check return values,
exceptions, DOM observations and ordered effects, then use Paint it red and
Move right twice in each page. The fill should be red, with two translate
operations and a 40-pixel displacement. The deliberate exception is an
empty onclick attribute. The original installs it and the page policy refuses it.
The comparison covers the cases shown, without asserting equivalence for every
selector, attribute or browser.

## Prepare a reader revision from the signed-in frontend

Open parse-frontend-syntax in the API catalogue, choose Revise its steps
and download the active declaration, fixtures and provider references.
The offline companion uses only this selection and the verified local reader.
It does not log in or publish.

```sh
node --import ./tools/frontend-kernel/register.mjs tools/frontend-kernel/parser/frontend-release.mjs prepare "$basis"
```

The revision folder holds the declaration, entry, provider changes and catalogue
file. Compare the selected guard with the proposed one. The latter must admit the
new program and the one serving the active catalogue for rollback. In Maintenance
open apply-declared-change and enter the fields of each reviewed request. Confirm
COMMITTED from its output before moving on. Read back the dependency from its
returned digest after the first change. Use the full published declaration JSON
as the next input. Do the same for the provider. The companion checks that the
readbacks name the expected current objects and match the proposed semantics.

```sh
node --import ./tools/frontend-kernel/register.mjs tools/frontend-kernel/parser/frontend-release.mjs continue "$basis" "$dependency"
node --import ./tools/frontend-kernel/register.mjs tools/frontend-kernel/parser/frontend-release.mjs continue "$basis" "$dependency" "$provider"
```

Complete the port, provider, label and binding in numbered order. Use the
catalogue's revision file control to stage the prepared command and cases.
Check the basis and the scope of the change. Publish and activate separately
with the owner's authorization. Download the newly selected basis and check
the active program, provider and each case again.

```sh
node --import ./tools/frontend-kernel/register.mjs tools/frontend-kernel/parser/frontend-release.mjs verify "$activated"
```

## Staging verification on December 20, 2026

The [saved project](https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project&project=2c64bea7-8ace-ed36-5bf1-a4f04c3ca9c4)
uses the TypeScript blob with SHA-256
`eb56798122534f4c78c3ec5b8e8787cad39275f68b954020f28caa2936512539`
and the separate entry with SHA-256
`235e53e74baf00e2688f37dc6868ddc83411cccdc59d6413b0d07ece958fb6ee`.
The web releases [53339018](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/50656435018)
and [fec66823](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/50657277249)
succeeded and each was observed at the staging health read.

Reader 39 returned WRITTEN with zero sources and 14 gaps on the entry
([run output](https://sidefx-web-staging.azurewebsites.net/workspace/runs/33e8e060-e363-6c4b-2214-183eb291eac8/output)).
The initial Maintenance request [failed at execute](https://sidefx-web-staging.azurewebsites.net/workspace/runs/b17a68aa-0413-31a6-8a07-54158b8f5bfa/events?after=0)
with DECLARED_CHANGE_ENVELOPE_INVALID. The corrected form sends the declared
change's three fields at the root. The following receipts each returned COMMITTED.

| Declaration | Observed selection | Retained output |
| --- | --- | --- |
| Dependency | Revision 18, `610b194c` | [6a9f6460](https://sidefx-web-staging.azurewebsites.net/workspace/runs/6a9f6460-61a4-d5ad-3955-e8d253b10d28/output) |
| Port | Already declared, `c83d6a92` | [4bdf6a09](https://sidefx-web-staging.azurewebsites.net/workspace/runs/4bdf6a09-db2c-51d1-3536-34c78e691e10/output) |
| Provider | Revision 18, `7fbe7a88` | [8eedd9c1](https://sidefx-web-staging.azurewebsites.net/workspace/runs/8eedd9c1-fc7c-6c5e-51e6-990268fa9e5b/output) |
| Provider label | Updated | [0d22c5f7](https://sidefx-web-staging.azurewebsites.net/workspace/runs/0d22c5f7-a770-79a1-4427-c03ca1f9ddfd/output) |
| Binding | `cdd720d0` | [9af8e4fe](https://sidefx-web-staging.azurewebsites.net/workspace/runs/9af8e4fe-d928-d560-0fbd-2191381a0489/output) |

Generation 93's 17 retained cases matched the local revision 39 reader.
The proposed reader replayed 21 ordered cases. In Chrome the comparison
matched 11 cases and exposed the event attribute difference above. Both
fixtureRun and fixtureRunOf reproduced the outcomes and results of 55
observed calls, including a success in each of eight circuits. This is local
evidence from captured calls. It does not cover every possible outcome.

The catalogue [publication](https://sidefx-web-staging.azurewebsites.net/workspace/runs/60e8888b-a829-b617-b34e-55aa80330afd/output)
returned PUBLISHED for the reader steps and fixtures. Generation 93 was still
selected. After the separate [activation](https://sidefx-web-staging.azurewebsites.net/workspace/runs/912e7935-23d8-2f77-1a9f-57314f09648f/events?after=0)
the [catalogue](https://sidefx-web-staging.azurewebsites.net/circuit/api-catalogue?sel=command%3Aparse-frontend-syntax)
and [published index](https://sidefx-web-staging.azurewebsites.net/workspace/host-catalog/index)
selected generation 94 at
`sha256:2d5d189bd6be1fff442d1a6abfc5c62d8554d047ed7ed17d0044fee88598d1be`.
The selected provider and its referenced dependency both read back current at
revision 18. The guard admits both the previous and new reader programs.

The activation run itself still showed `capturing` and its output was null
at the last check. No second activation was submitted. Evidence of the
selection comes from the active reads and the subsequent IDE runs. The
catalogue showed the reviewed document digest
`sha256:d387b39841073cdb4ed8484b2b061325060cbf647ffaa332a7f241fc885e4798`.
Its 21 ordered inputs and expected answers matched the prepared list byte for
byte. Running the offline verification against the downloaded generation 94
selection confirmed the active program
`sha256:c9b36b972c111598c26c8ba5466d50daeb5cd0b5965e424b8108eb8e7a69fb9d`
and reproduced all 21 answers, in order, with zero gaps. This replay is
separate from the missing final activation receipt.

The first run after activation returned complete writings for the
[entry](https://sidefx-web-staging.azurewebsites.net/workspace/runs/403fdfa5-8908-f7aa-19d3-b339ec15c7b3/output)
and [library](https://sidefx-web-staging.azurewebsites.net/workspace/runs/1d8f7992-0f92-9a90-914b-3e2f2e96c5dc/output).
Expanding the preview revealed a pane covering the frame. The
[preview fix](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/50659950305)
deployed successfully. The staging health read served
`49955cd9c980db59a47e139338ca24f2bb2ff5cb`.

On that release the signed-in IDE reopened both saved files. One press of
Run circuit produced the following completed readings using revision 40 of
`node-module-mappings.v1`. Both imports resolved to the exact TypeScript digest.

| File | Circuits | Gaps | Retained output |
| --- | ---: | ---: | --- |
| src/main.js | 3 | 0 | [b10eee5f](https://sidefx-web-staging.azurewebsites.net/workspace/runs/b10eee5f-0277-7ceb-c5f6-ccf5e25ec1a5/output) |
| src/index.ts | 5 | 0 | [7cc259fe](https://sidefx-web-staging.azurewebsites.net/workspace/runs/7cc259fe-9e3f-f4cc-d6ac-207045b2a7ac/output) |

In Chrome the initial fill was steelblue. Paint it red changed it to red and
selected the callback on line 13. Move right selected line 17 and moved the
rectangle 20 pixels. Both controls worked in the expanded view. After a second
move and restoring the compact pane, the rectangle remained red and its
position had changed from x = 24 to x = 64 in the frame. The outcome was
RETURNED. Pressing Run circuit again on unchanged files reset the shape to
steelblue with no transform. The latest two reader runs stayed the same.
These are browser observations. The desktop frame transport passed
its automated check. The native desktop client was not exercised interactively.
