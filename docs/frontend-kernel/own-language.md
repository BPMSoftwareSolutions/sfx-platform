# Work in your own language in Project code

[Governing principle](../scenario-driven-architecture.md) · [Product contract](../sla/product-contract.md) · [What Project code does](project-scenarios.md) · [Needs](../request-scenario-resolution-backends-2026-12-21.md) · [Projects](../coding-agent/projects/README.md)

**Current guide, January 1, 2027.** A developer who knows Java, C#, Node or Python starts in that language and calls
what the estate already does, without learning SideFX first.

## What works today

| You want to | Do this in Project code |
| --- | --- |
| Start a project in your language | Name it in **New project**, choose Java, C#, Node or Python, and press **Create**. It opens on its main file. |
| Edit it | Type in the file. What you type stays on this device, marked unsaved, through a reload and every change of file or window. |
| Save it | Press **Save**, or Ctrl+S (Cmd+S on a Mac). Only what you save is kept in the project. |
| Find it again | It stands under *In your own language* in your projects, with its language beside it. |

Everything else in the workspace says what it waits for when you press it. Nothing stands in for an answer that isn't
there: no example project, capability or run is ever shown in yours.

## What it still waits for

Each row is a provider that isn't served yet. The [needs record](../request-scenario-resolution-backends-2026-12-21.md)
says what each one is.

| To do this | This has to be served | By |
| --- | --- | --- |
| Open a repository of yours here. A GitHub repository opens in Transform today | `open-native-project` | API catalogue |
| Read a file's namespace, imports and dependencies with its language's own service | `resolve-language-service` | sfx-platform |
| Find a capability from the line that needs it | `find-capability` | API catalogue |
| Write the typed call into your code | `generate-capability-binding` | API catalogue |
| Build your code | `build-native-project` | sfx-platform |
| Ask for one live run and approve it | `admit-capability-run`, over the admission that exists today (`POST /runs`) | sfx-platform |
| Turn a rule in your code into a capability | `read-native-rule`, then `compare-native-results` | API catalogue |
| Have an agent do the work while you watch | `guide-walkthrough`, on the page walker of [issue 100](https://github.com/BPMSoftwareSolutions/sfx-platform/issues/100) | sfx-platform |
| Record it and write a video | `record-walkthrough`, then `export-walkthrough-video` | sfx-platform |

A file can't be added, renamed or deleted in this workspace yet. No scenario covers it.

## The nine scenes

Each scene has one canonical feature, and each step of the scene is one of its scenarios.

| Scene | Feature |
| --- | --- |
| `start` | [Open a project in the engineer’s own language](../../live-circuit/circuit/agent/frontend/data/resolution/features/open-native-project.v1.feature) |
| `discover` | [Find a capability from the code that needs it](../../live-circuit/circuit/agent/frontend/data/resolution/features/discover-capability.v1.feature) |
| `integrate` | [Call a capability from the engineer’s own code](../../live-circuit/circuit/agent/frontend/data/resolution/features/integrate-capability.v1.feature) |
| `run` | [Build, run and debug the application that calls a capability](../../live-circuit/circuit/agent/frontend/data/resolution/features/run-native-client.v1.feature) |
| `contribute` | [Turn a rule in the engineer’s own code into a capability](../../live-circuit/circuit/agent/frontend/data/resolution/features/contribute-native-rule.v1.feature) |
| `release` | [Verify a rule against the engineer’s code and publish it](../../live-circuit/circuit/agent/frontend/data/resolution/features/publish-native-rule.v1.feature) |
| `reuse` | [Use a published capability in another project](../../live-circuit/circuit/agent/frontend/data/resolution/features/reuse-capability.v1.feature) |
| `direct` | [Watch an agent do the work and direct it](../../live-circuit/circuit/agent/frontend/data/resolution/features/direct-walkthrough.v1.feature) |
| `record` | [Record a walkthrough and review it](../../live-circuit/circuit/agent/frontend/data/resolution/features/record-walkthrough.v1.feature) |

## What always holds

- **Nothing live happens by itself.** A case runs on the answers its providers recorded. A live run and a publication are
  each asked for apart, and approved apart by the signed-in engineer for one exact revision. An agent can't approve either.
- **No line reaches your code unseen.** The change is shown file by file first. It can't be written while something stands in
  its way, and undo gives back every byte.
- **A rule the reader can't read is named at its exact characters.** It is never guessed, and never given to a model.
- **A comparison is for the revision it ran on.** Change the method, the circuit or a case, and Publish is blocked until
  you verify again.
- **You stay in charge of a walkthrough.** It presses only what you approved and reads a field back before it saves it.
  Paused, cancelled or taken over, it keeps the steps it finished and takes back a half-made one.
- **A classified value is never in a recording,** its captions, its narration or its files.

## Where it is written

| Part | File |
| --- | --- |
| The state and every rule of the workspace | [`js/native.js`](../../live-circuit/circuit/agent/js/native.js) |
| The walkthrough and its recording | [`js/native-walk.js`](../../live-circuit/circuit/agent/js/native-walk.js) |
| How it is drawn | [`js/native-draw.js`](../../live-circuit/circuit/agent/js/native-draw.js) |
| A project of the engineer's own: made, opened and kept | [`js/native-project.js`](../../live-circuit/circuit/agent/js/native-project.js) |
| Words, keys and languages | [`native.json`](../../live-circuit/circuit/agent/frontend/data/resolution/native.json) |
| Each language's first files and how a call is written in it | [`native/`](../../live-circuit/circuit/agent/frontend/data/resolution/native/) |

A new language is a template, a binding and a row in `native.json`. No code changes. Every control answers to a fixed name:
`data-t="nat:…"` for a press and `data-form="nat-…"` for a field. People, keys and the page walker all use the same ones.

## Check it

~~~sh
node --import ./tools/frontend-kernel/register.mjs --test live-circuit/circuit/agent/frontend/native-project.test.mjs
~~~

This holds what the workspace must never do, and makes, types in, saves and reopens a project in each language. The nine
scenes replay with the others in `resolution.test.mjs`, from kept evidence that no client is served. **A replay proves the
screens and the rules. It doesn't prove a provider.** Of everything the scenes show, only the `place-order` circuit's runs
are recorded from a real kernel. The live walk is the owner's, and can start once the providers above are served.
