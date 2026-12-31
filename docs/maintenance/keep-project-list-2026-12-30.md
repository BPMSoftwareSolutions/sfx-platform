# Keep Project List on staging

**30 December 2026 · `sidefx:capabilities` · `keep-project-list`**

> **Replaced the same day.** Project code now keeps each fact with its own project in MongoDB, through
> [`arrange-my-projects`](project-versions-2026-12-30.md). This capability stays declared, and the page no longer calls it.

[How to use the list](../coding-agent/projects/README.md#keep-the-list-of-projects-short) ·
[Keep Project List in Project code](https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project&project=88616d8f-c2a5-3a34-fd3e-03d444d7c7b0&view=assembly) ·
[Prepare Capability Declaration in Project code](https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project&project=487aa7bf-abc1-1cee-d78a-a693cade7f26&view=assembly) ·
[Maintenance](https://sidefx-web-staging.azurewebsites.net/circuit/maintenance?open=keep-project-list&namespace=sidefx%3Acapabilities)

An engineer archives, renames or sets apart projects, and every device should show it. No capability kept that, so this
one was created with [the first-release guide](create-estate-capability.md). It is a pure decision. It takes what was last
kept and one change, and answers with the whole list. It calls no provider and writes nothing itself: the estate keeps
each run's answer for the person who ran it, and the page reads the newest one. The API catalogue, the API host and the
runtime kernel are unchanged.

## Source and cases

| Item | Where | Result |
| --- | --- | --- |
| Canonical feature | [keep-project-list.feature](../../tools/page-circuits/features/keep-project-list.feature) | Compiled in [4201f52f](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=4201f52f-f7a2-9261-9b9e-0c57d86b6f28) |
| Cases | The project's fixtures, on the frontend kernel | 9 of 9 held |
| Coverage | The shared engine's coverage rule, run locally | No gaps and no unbounded input |
| Writer of the requests | [prepare-capability-declaration.feature](../../live-circuit/circuit/agent/frontend/data/interface/prepare-capability-declaration.feature) | 6 of 6 cases held |

`prepare-capability-declaration` is a tool in Project code, not an estate capability. It takes a compiled circuit and its
feature, reads what is declared under the ID now, and writes three separate requests. It refuses a circuit that calls
providers, an ID that differs, and a base it wasn't told to replace. Use it for any capability that is one decision.

## Release

The ID was unused before the first publication, so there was no revision to replace.

| Step | Run | Read back |
| --- | --- | --- |
| Publish | [2f9bb049](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=2f9bb049-c2f4-8be5-ed82-2dfe4de83a0e) | `COMMITTED`. The operations read still answered 404 |
| Activate | [094c7294](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=094c7294-6ed7-af8f-7e16-17c71643fa9e) | `COMMITTED`. The operations read answered |
| Bind the feature | [5285bb1f](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=5285bb1f-a1ba-86ea-45aa-ba445086a126) | `COMMITTED`. The text sent has the feature's digest below |
| Selected document | [8b0ffe83](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=8b0ffe83-be86-beca-c7b6-8efc95fabec4) | Equal, field for field, to what was published and activated |

| Item | SHA-256 |
| --- | --- |
| Feature | `fa50b7e6c4e4a3087c9fda298a004c0917a3f8578364a2eccb90646afecedc33` |
| Circuit | `daf2cc0fa1907948c7e8042b3ef3458cbcbe369b8b319fdcc0aa6654a141f554` |
| Publication | `0f1c18a21fd7c5539becda97289c7785068937e81afbdabf14ef8df66b6b0ea5` |
| Selected document | `b37d5d5df8716a83128a9aef3fafbecd38a1ef2e9715d567fc3b022cbf9efc70` |

## Fresh runs in Maintenance

These used `list: "check"`, which the page never reads.

| Case | Run | Outcome |
| --- | --- | --- |
| Two projects kept as tests | [cb38f98e](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=cb38f98e-09c9-be72-1cca-6369d5f8b857) | `KEPT` |
| An archive taken back | [4f929347](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=4f929347-48cb-3c06-99b1-e3b9127d6bce) | `KEPT` |
| A project renamed | [4a620c27](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=4a620c27-2235-bc25-d4a8-a2e73cf7f32d) | `KEPT` |
| A draft just made | [9792ba21](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=9792ba21-1ddf-12ef-e30d-3c97ab3a3378) | `KEPT` |
| One name for several | [fb392b9e](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=fb392b9e-e27b-3df9-07de-63f6c8d4df77) | `REFUSED`, the list unchanged |
| A blank name | [4674bb5a](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=4674bb5a-83ff-e8a8-ebef-e33118a80115) | `REFUSED`, the list unchanged |
| Nothing said | [ffd7cb56](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=ffd7cb56-424d-349e-d54d-7bdfe4e3e021) | `REFUSED`, the list unchanged |
| A draft of itself | [949978cc](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=949978cc-0de6-4344-925d-bc1e93f24cac) | `REFUSED`, the list unchanged |

## The first consumer

The consumer is Project code's list of projects. Its presses made 15 runs on the real list between 22:38 and 22:51 UTC,
each `KEPT`, in 3 to 7 seconds. The first is [1d7b0f5d](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=1d7b0f5d-420f-4a25-e102-7fbb7e04b3ca) and the last
[f51bb968](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=f51bb968-7d1f-d123-0153-5e62ff62816c). They set 8 projects apart as tests, archived 16 left by earlier checks,
and tried, kept and dropped three drafts of one test project.

## What isn't established

- The bound feature text wasn't read back from the estate. The receipt says `COMMITTED`, and no published read carries it.
- Two devices changing the list in the same moment can lose one change. The newest answer is read just before each
  change, which narrows the gap without closing it.
- The list is held in the person's retained runs. If those were ever trimmed, what was said of the projects would go with
  them. The projects themselves would stay.

**To recover.** Take the page back to the revision before it read this list. Every project is then listed as it was made,
and nothing in the projects themselves changes. The capability can stay: nothing else calls it.
