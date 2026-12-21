# Running a page project

[Project feature](page-project.feature) · [Project contract](../../live-circuit/circuit/agent/frontend/contracts/project.schema.json) · [Project scenarios](project-scenarios.md)

A browser library needs a caller. For the tiny-svg-editor qualification the two
files are the [unchanged TypeScript source](https://github.com/BPMSoftwareSolutions/tiny-svg-editor/blob/fe49bb40c12d551e304fd48560f25be55365f81c/src/index.ts)
and a [page entry](../../tools/frontend-kernel/page/main.js) that draws a shape and calls the exports.
The entry is local to the project. Nothing is written to the library repository.
The [editable drawing project](https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project&project=f6180f81-a232-3d96-fcf1-87a678e95529)
uses a [larger entry](../../tools/frontend-kernel/page/editor/main.js) with the same library.

## Open and run

In [Project code](https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project)
paste a public GitHub URL into **GitHub repository URL** and press **Import
and run**. From an open project, choose **GitHub** in Files to show the same
controls. Import creates a new project. A plain repository URL selects the
head once. To select an exact revision, paste its GitHub commit link or a
tree link with a full 40-character commit SHA. The importer accepts HTTPS
URLs without credentials, query parameters or fragments. Private sources
and branch links are outside this flow.

The IDE asks the published public inventory and file reads used by Foundry.
It verifies the commit, path and SHA-256 of each file. It keeps the import
origin, run ID and original source digests in project.json. The Files
pane links to the inventory in Run analysis. Reopening reads the saved
edits. Press **Run circuit** to run that draft again. A later import at
another commit creates a separate project.

The browser profile accepts small source trees with up to 98 JavaScript
or TypeScript files and a 1 MB draft. It skips test files, type declaration
files, configuration scripts, hidden directories, dependencies and generated
build folders. The entry can be given explicitly as a repository-relative
path. Otherwise the IDE looks for the entry in project.json, then for
main, app or index in src or the root, or a sole source file. An ambiguous
choice requires an entry. Only the entry field is taken from a remote
project.json. No package scripts are used.

For a library with no page, **Reuse my saved page if the library matches
exactly** lets the IDE copy a separate caller from a single same-named
project if all the imported sources match. The Files pane identifies the
caller. Clear this option to run just the repository. When the entry draws
nothing, choose a function from its exports and enter arguments as a JSON
array. **Call** invokes the converted export. With **Pass an SVG rectangle
first** selected the frame creates a rectangle and passes it as the first
argument. For tiny-svg-editor, call `setAttrs` with `[{"fill":"red"}]`,
then `translate` with `[20,0]`. Both should return true. The same rectangle
stays in the preview between calls.

## Change the drawing in the IDE

Open the editable drawing project and choose **Run circuit**. Expand Preview
for more room. Choose a shape button to add and select a rectangle, circle,
triangle or diamond. Drag from any point on a shape. A highlighted container
will accept it when released. The caption shows the selection and its parent.
Drag the container by its label or background to move its contents together.
Drop a shape onto another container to transfer it, or onto the canvas to
remove it from the group. **Paint it red** and **Move right** act on the
selection.

To nest groups, drag a container by its header into another container. Aim
at the background of the intended parent and release when it highlights.
The child shrinks to fit and its contents move with it. Drag its header
back onto the canvas to restore its original scale. A drawing supports up
to four container levels and 64 items in total. A parent cannot be dropped
inside its own descendants.

### Save a drawing and open it again

1. Enter a **Drawing name** in Preview and press **Save drawing**. Use up to
   48 letters, digits, spaces, underscores or hyphens starting with a letter or
   digit. Wait for **Saved** and the name. Change the name to save a copy.
2. Return to the same project and press **Run circuit**. Select the name
   under **Saved drawings** and press **Open drawing**. If the current canvas
   has unsaved changes, the IDE asks for a second press before replacing it.
3. Continue editing and save under the same name to update the drawing.
   If another tab has changed the stored file, reload the project or save
   the current drawing under a different name. The IDE checks before writing
   and verifies afterward. Avoid simultaneous saves to the same drawing.

The IDE stores each drawing in a separate `drawings/*.drawing.json` project
edit through the project's conversation. It reads the file back before
showing **Saved**. The list belongs to this project. It stays outside the
source tree, the revision digest and GitHub page reuse. The original library
repository never receives these files.

A page opts in by exporting `saveDrawing()` and `openDrawing(rows)`. The IDE
invokes those exports on the running SEJ through the frame's private port.
The [version 1 checks](../../live-circuit/circuit/agent/js/drawings.js)
accept an ordered list of shape kind, name, parent, local x and y, paint
and selection. Parents precede children. Only the IDE chooses the file path
and admits a save on a button press. The frame receives no file access.
The restore allowance scales with the number of checked items and ends
when the operation returns.

### Change the source

Change `src/main.js` in Project code to edit the controls or drawing logic.
For instance, change the radius in the Circle branch of `makeShape`. Once the
edit is kept, **Run circuit** reads the new draft and starts a fresh drawing.
Source edits and drawing saves are independent. Save the drawing first to
keep the current layout across runs.
The drawing buttons come from the page entry. Importing the original TypeScript
alone exposes the library exports.

### Read a long circuit on the board

A circuit opens fitted to the board, so a long one such as
`src-main-initialize` starts as a thin strip. **Zoom in** and **Zoom out**
change the scale by one step about the centre. The wheel zooms about the
pointer, and a drag moves the circuit without pressing the part it ends on.
**Fit** shows the whole circuit again. Pressing a part frames it with the parts
it touches, at a scale its labels can be read, even after a zoom or drag.
With a part open, Fit returns to that part if you have moved away. Otherwise
it shows the whole circuit and keeps the part open. A manual view stays put
across redraws until Fit or until another part or check opens. The board uses
the [inspection's camera](../../live-circuit/circuit/agent/js/boardcam.js).
Zooming changes no project state, admits no run and leaves a playing run playing.
Presses in quick succession each count a whole step.

### Resize the panels around the preview

Drag any splitter, collapse a panel or resize the window while the preview runs.
The preview's frame stands over its pane, not inside it, so the page moves and
sizes the frame whenever a panel, the pane, the window or a scroll changes. The
drawing inside fits the frame's new width. The running page keeps its state.

### Download the SEJ

The download button in the board's header, beside the zoom tools, saves the
circuit the board shows as `<circuit>.sej.json`. That file is the SEJ source the
reading wrote, unchanged. **Download SEJ** in the bar saves every circuit of the
draft or revision the board shows as `<project>.draft.sej.json` or
`<project>.revision-<n>.sej.json`. The file holds the project's name, that side,
its digest and each module's written SEJ, as the preview runs it. Both files are
made from what the page already holds
([`ideSej`](../../live-circuit/circuit/agent/js/ide.js)), so neither asks the API
anything. A draft no reading has answered draws no circuit, so neither download
is offered until **Run circuit** reads it. The desktop asks where to save the
file, unless `SFX_DESKTOP_DOWNLOADS` names a folder.

### Check the board and the preview

Check both in a visible signed-in client with the saved `sfx login` session:

```powershell
node tools/frontend-kernel/page/project-panels.mjs web          # sidefx-web-staging
node tools/frontend-kernel/page/project-panels.mjs web local    # this checkout's web image, against api-staging
node tools/frontend-kernel/page/project-panels.mjs desktop      # the desktop app from this checkout
```

The [check](../../tools/frontend-kernel/page/project-panels.mjs) opens the editable
drawing project from the shell's list. Pass `--project <id>` for another project.
Opening a project admits no reading, so the check presses **Run circuit** when the
board has no circuit yet. That admits the project's `parse-frontend-syntax` reading
and nothing else. The check then presses each zoom control and measures the drawn
scale and label height. It drags the preview, lower row and Files splitters and
resizes the window. After each change it compares the frame with its pane and the
drawing with the frame. Last, it presses both downloads and reads the files: the
board's file must be the circuit it shows, and the bar's must hold it and every
circuit tab, named by the side the bar names. Panel sizes and the desktop's
downloads stay in the check's fresh profile. It fails on
any other request that isn't a read. Leave its window alone while it runs, because
your own press changes what it measures.

## Import from a folder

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
It allows SVG geometry, paint, selectors, text, button clicks and pointer
gestures on SVG elements. The page can inspect pointer coordinates and the
scale and translation of an SVG screen matrix, hit test within the frame and
capture the pointer on press. The provider rejects event attributes, navigation,
HTML injection, network calls and storage. An opaque sandbox and a private
message port separate it from the signed-in application. The IDE follows the
outermost returned circuit to its source. This trace identifies the callback.
It does not establish parity.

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

For the drawing entry use the same verified library and start the comparison
in editor mode.

```sh
node --import ./tools/frontend-kernel/register.mjs tools/frontend-kernel/page/compare.mjs --editor
```

Open the printed address and choose **Run gesture comparisons**. The
[gesture checks](../../tools/frontend-kernel/page/editor/gestures.js) give the
original and the SEJ the same pointer coordinates and button presses. They
check expected positions and membership, then compare SVG markup and capture
requests at each step. Synthetic events exercise cancellation and a second
pointer. The check supplies the events after capture. Exercise native dragging
separately in the signed-in preview.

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

## GitHub URL acceptance on staging, December 20, 2026

The [frontend deployment](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/50662129516)
succeeded and the staging health read returned
`ba65c123989db1b98146a9b2d34117e64f3d9a79`. Generation 94 already provided
both public reads. The preceding release offered Add files and Add folder
only. The new release showed the URL field on Project code and under GitHub
in an open project's Files pane.

In signed-in Chrome a branch link ending in /tree/main showed the URL
guidance. Pasting the [repository URL](https://github.com/BPMSoftwareSolutions/tiny-svg-editor)
and pressing Import and run once produced the following evidence.

| Step | Result |
| --- | --- |
| [Public inventory](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=bc698183-f737-244d-09a9-94d53e35e398) | Seven paths at `fe49bb40c12d551e304fd48560f25be55365f81c`. Only src/index.ts was application source. |
| [Project edit](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=c24cc208-5ce9-4bbe-10ee-5c3261549fb4) | KEPT. The [new project](https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project&project=f6180f81-a232-3d96-fcf1-87a678e95529) kept the original digest, commit, inventory ID and separate caller from the matching saved project. |
| [Entry](https://sidefx-web-staging.azurewebsites.net/workspace/runs/535a12e9-d537-7e53-07d1-745268f06f31/output) and [library](https://sidefx-web-staging.azurewebsites.net/workspace/runs/df27cc01-9797-b8e8-d78b-449caf65cf34/output) | Revision 40, three and five sources respectively, zero gaps. Both imports resolved to the verified library digest. |
| Browser interaction | Paint changed steelblue to red. Each Move right advanced x by 20, from 32 to 52 to 72. The board followed the callbacks on lines 13 and 17. |
| Reload | The source, entry and provenance reopened without a preview. The latest repository and reader run IDs stayed the same. |
| Run circuit after reload | The [entry](https://sidefx-web-staging.azurewebsites.net/workspace/runs/2f546ea3-5d71-d102-0ad0-c31cc026e847/output) and [library](https://sidefx-web-staging.azurewebsites.net/workspace/runs/511cb299-2110-959a-4705-4687ad99169d/output) had the same source digests, bindings and circuit names, with zero gaps. The initial blue shape returned. |

The standalone export controls were also exercised in the local Chrome
comparison with the original TypeScript as the sole imported module. With
the rectangle option enabled, setAttrs and two calls to translate returned
true, turned the rectangle red and moved it 40 pixels. The 11 matching
behavior cases, the refused event attribute and 55 matching replays remained
unchanged. Neither the separate desktop app nor private GitHub access was
part of this browser acceptance.

## Drawing editor acceptance on staging, December 20, 2026

The [frontend deployment](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/50664164470)
succeeded. The staging health read returned
`0880a626d40dce267c6f8009a9bb4b28f027a9c9`. The release added pointer
support to the browser provider. The editor itself was a separate
[project edit](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=2e46922f-35a5-974b-860a-8cb5a30e3348)
made through **Add files** with `src/main.js` selected. The result was KEPT.
The saved entry matched the checked drawing source at
`4f017297e39d716feeaca12f25087df58520d5317d5466d04e727efb423d6520`.
The project read returned unchanged digests for `src/index.ts` and `project.json`.

| Check | Result |
| --- | --- |
| [Entry](https://sidefx-web-staging.azurewebsites.net/workspace/runs/49e4b10a-37e0-c109-fe88-371f2f4447f2/output) and [library](https://sidefx-web-staging.azurewebsites.net/workspace/runs/65f4224c-3ff7-bd34-80dd-796976df0fee/output) | Reader revision 40 wrote 18 and five sources respectively with zero gaps. Both imports bound to the saved library digest. |
| Native dragging in signed-in Chrome | Rectangle 1 became a child of Container 1. Its local transform stayed fixed when the container moved. Dropping it outside restored canvas membership. Paint turned it red and Move right advanced it by 20. |
| Add and transfer | All four shape controls and a second container worked. Diamond 3 moved from Container 2 to Container 1. It kept its position relative to Triangle 6 when their group moved. |
| Smaller preview | A circle dropped into the container below the label. The board followed the release to `src-main-finish` and showed RETURNED. |
| Reopen and run again | Reopening restored the source with no preview. The next [entry](https://sidefx-web-staging.azurewebsites.net/workspace/runs/f725c2be-930d-eeaf-4032-c57ae719f5e9/output) and [library](https://sidefx-web-staging.azurewebsites.net/workspace/runs/cc961b5d-9971-bc84-2f4c-3aa84f9dc0db/output) had the same digests, circuit names, bindings and zero gaps. The default three shapes and empty container returned. |

All 17 local observations matched between the original drawing entry and its
SEJ in Chrome. No mismatch remained in those cases. Physical touch input,
native capture loss and the desktop client were outside this browser check.

## Drawing storage and nesting on staging, December 20, 2026

The [frontend deployment](https://github.com/BPMSoftwareSolutions/sfx-platform/actions/runs/50685197813)
served `31314a5dd053e84bf9a88c6053186150ab3e301c` on staging. The IDE
[kept the editor change](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=d201a580-eab9-47c9-ef9b-2d533595ff69)
in the imported project. The library and project declaration stayed unchanged.

| Check in signed-in Chrome | Result |
| --- | --- |
| [Page](https://sidefx-web-staging.azurewebsites.net/workspace/runs/5da4b51f-1b3d-e725-e34e-07633c27a4de/output) and [library](https://sidefx-web-staging.azurewebsites.net/workspace/runs/c46fc9ec-454c-08e2-961b-03568ba8d3f2/output) | Reader 40 wrote 26 and five sources respectively with zero gaps. The entry exported saveDrawing and openDrawing. |
| [Save Nested shapes](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=be6a3170-8540-ea77-30dd-b47c912091c8) | KEPT. The triangle moved with three nested parents. All seven rows were retained in the project. |
| [Rerun the entry](https://sidefx-web-staging.azurewebsites.net/workspace/runs/caf198cf-8aba-4e87-fe1f-1081eb4a38e2/output) and [library](https://sidefx-web-staging.azurewebsites.net/workspace/runs/821afd26-5be7-7c75-1f55-db095ff9e298/output) | Reload restored the source without running it. Run circuit produced the same digests and exports and a fresh canvas. Open drawing in the smaller pane restored every row in order. The board showed src-main-open-drawing and RETURNED. The latest reader and edit run IDs stayed unchanged across Open drawing. |
| [Save Four levels](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=bbf58432-fc7d-5025-f9d1-290ef810d741) | KEPT. A red triangle in Container 4 inside Container 3, Container 2 and Container 1. The first file stayed unchanged. |
| [Update Nested shapes](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=a298dba6-dcd4-c152-1031-9850afb4df52) | KEPT. A circle, diamond and triangle occupied successive levels. Both drawings reopened with every field matching. Lifting Container 4 kept the red triangle inside. Switching drawings with unsaved changes required a second press. The source files, project declaration and four-level copy stayed unchanged. |

The local comparison exposed a restore that exhausted the normal per-event
allowance at 32 containers. With the bounded restore allowance, all 28
observations matched between JavaScript and SEJ, including 64 containers.
The [storage checks](../../tools/frontend-kernel/page/drawings.test.mjs)
also cover refused edits, mismatched readback and stale requests. The live
check did not exercise concurrent clients, physical touch or native desktop.
