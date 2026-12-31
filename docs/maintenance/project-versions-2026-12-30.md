# Project versions on staging

**30 December 2026 · `sidefx:capabilities` · `keep-project-version`, `open-project-version` and `arrange-my-projects`**

[How to use versions](../coding-agent/projects/README.md#go-back-to-an-earlier-version) ·
[The MongoDB pilot](../mongodb/SideFX-MongoDB-Pilot.md) ·
[Keep Project Version](https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project&project=ae8daf48-d189-99b5-1903-4105ddcd0d3f&view=assembly) ·
[Open Project Version](https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project&project=07b9be41-0dad-8d2c-0499-d008d936bb6e&view=assembly) ·
[Arrange My Projects](https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project&project=bf1cacbf-5cec-cda7-e335-70ca4d621d9c&view=assembly) ·
[Project Store Providers](https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project&project=1e680c6c-3bdc-3e41-1764-5cecd876fe52&view=assembly)

This is the first slice of the [MongoDB pilot](../mongodb/intent.md). MongoDB now keeps whole versions of a project beside
its own saves, which stay as they are. It also keeps what the engineer said of each project: its name, whether it is
archived, a test or a draft. The API catalogue, the API host and the runtime kernel are unchanged.

| Capability | What it does | In Maintenance |
| --- | --- | --- |
| `keep-project-version` | Keeps the changed files, the file list and the version, then moves the project to it if the project still stood where the caller saw it | [keep-project-version](https://sidefx-web-staging.azurewebsites.net/circuit/maintenance?open=keep-project-version&namespace=sidefx%3Acapabilities) |
| `open-project-version` | Reads one version, each file checked against its digest, or lists the versions. It runs nothing in them | [open-project-version](https://sidefx-web-staging.azurewebsites.net/circuit/maintenance?open=open-project-version&namespace=sidefx%3Acapabilities) |
| `arrange-my-projects` | Writes only the facts named, on the projects named, and reads the whole list back | [arrange-my-projects](https://sidefx-web-staging.azurewebsites.net/circuit/maintenance?open=arrange-my-projects&namespace=sidefx%3Acapabilities) |

| Collection | What it holds |
| --- | --- |
| `project_documents` | Each file once, as its exact bytes, under its digest. The file list of a version and the version itself, which names the one it came from, are documents here too, under their own digests |
| `project_heads` | One for each project: the version it stands at, and what was said of it |

Every record is under the person who ran the capability. The next release added `contract_edges`, and revised `keep-project-version` and the
caller provider: [Contract uses on staging](contract-uses-2026-12-30.md). The digests below are this release's.

## Source and cases

| Feature | Compiled in | Cases held in Project code |
| --- | --- | --- |
| [keep-project-version.feature](../../tools/page-circuits/features/keep-project-version.feature) | [a0828524](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=a0828524-db27-c13b-0f31-5423560c2038) | 13 of 13 |
| [open-project-version.feature](../../tools/page-circuits/features/open-project-version.feature) | [09996388](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=09996388-4481-6755-d575-308e36b3ee05) | 12 of 12 |
| [arrange-my-projects.feature](../../tools/page-circuits/features/arrange-my-projects.feature) | [421c6eae](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=421c6eae-025a-4c1c-51e5-0df43e52cbef) | 9 of 9 |
| [mongodb-project-providers.feature](../../tools/page-circuits/features/mongodb-project-providers.feature), which writes the four providers' declarations | [443b6853](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=443b6853-8277-ca63-320b-d26ed62d568d) | 7 of 7 |
| [prepare-capability-declaration.feature](../../live-circuit/circuit/agent/frontend/data/interface/prepare-capability-declaration.feature), which now releases a circuit over MongoDB too | [8ecd3dde](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=8ecd3dde-4eb2-f637-7325-61ba56134ad5) | 8 of 8 |

The shared engine's coverage rule, run locally, finds no gap and no unbounded input in any of them. In Project code, each
provider of the first three is bound to its declaration in the estate, and their cases were run again after that.

The answers in the first three features' cases were recorded from the providers' own code on MongoDB 8.0. The released declarations were
then run on the same 34 cases as the circuits they came from. All 34 ended the same. A refused request opens the
identity read and never MongoDB's credential.

## Providers

Four providers were needed: one finds the person running the capability, and three keep, read and move. Each was reviewed
with `author-provider` before it was declared.

| Provider | Review | Library, by digest | Identity, by digest |
| --- | --- | --- | --- |
| `sfx-mongodb-project-caller-port.v1` | [3c1eec7b](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=3c1eec7b-5aac-321f-19db-e62ff9973450) | [0888075b](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=0888075b-5d69-e8a6-8562-38ee11ebd119) `880dd592…` | [ce18cc48](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=ce18cc48-71e9-0ecb-39cc-4ad6f12a59ab) `a4918c94…` |
| `sfx-mongodb-project-keep-port.v1` | [18b6ad5e](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=18b6ad5e-a720-f31a-9b91-a337c767a904) | [753edb7c](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=753edb7c-82dd-7ad8-71e7-542d5224c281) `f1726c6e…` | [aa3facec](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=aa3facec-ab2f-f279-384f-b28bfac14ffd) `0d89223a…` |
| `sfx-mongodb-project-read-port.v1` | [b6d1f779](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=b6d1f779-6cf6-1332-c6f4-d9a3d3ee4a61) | [a3c4774e](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=a3c4774e-c75f-1e20-3224-f4ff5de2b532) `2002d802…` | [b570efa8](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=b570efa8-1b13-0337-f422-158b0d0faeff) `c1915806…` |
| `sfx-mongodb-project-head-port.v1` | [2748777a](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=2748777a-b386-6fc8-2bdd-41fce8e340c0) | [733a0c82](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=733a0c82-76f1-dd4d-7313-e80aa54abf22) `5046c1a2…` | [d69938cf](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=d69938cf-a639-6771-3e4c-66a4814088e8) `a7b2c2be…` |

Each binding changed `run-declared-graph-execute`, one after another: [18fe0bff](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=18fe0bff-7dd1-e18c-dccf-3b36af34a898),
[94a27d12](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=94a27d12-fc41-30dd-013e-7ea71bd87d51), [466661b1](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=466661b1-87a8-89f4-63c3-20c218a60e84) and [043b3cba](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=043b3cba-615c-091d-c4de-96431aa61d62).

| `run-declared-graph-execute` | SHA-256 |
| --- | --- |
| Before the four, the point to recover to | `41e4193400d3d4fe52092ccd050a5abd018b76c2eaa3dfada770f7c66e383a36` |
| After them | `1bb5fc018616de125cc64d0584caaf6cf9042183e98322ed0296c0783130eb47` |

## Release

The three IDs were unused before their first publication. Every change below answered `COMMITTED`.

| Capability | Publish | Activate | Bind the feature | Selected document, read back |
| --- | --- | --- | --- | --- |
| `keep-project-version` | [5ad6e115](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=5ad6e115-46b9-91fc-4cec-695e875e6f63) | [6c1bca96](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=6c1bca96-2b7d-2ee8-0efa-6bceb504cb6b) | [c0e68fb5](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=c0e68fb5-62a3-347d-99be-d1a4eec94cdf) | [64b1c439](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=64b1c439-eb0c-bf95-d008-ef65a1bc333e) |
| `open-project-version` | [9259eaa2](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=9259eaa2-e59d-9843-a99e-d4a746431560) | [68fae4fb](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=68fae4fb-ebb4-1a0b-b5cc-6ceb10322558) | [88acace2](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=88acace2-24b5-2b02-909a-d272257fa0d3) | [af906edf](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=af906edf-9a40-590c-3c2c-18e4f19d3c3d) |
| `arrange-my-projects` | [fe36b43f](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=fe36b43f-bd06-7e99-fc33-43176e8dd482) | [d8eec88c](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=d8eec88c-a968-76d3-38ef-8a7623e4fa54) | [f84958db](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=f84958db-87a6-fae4-5ab7-a300fe655536) | [d51b4bd8](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=d51b4bd8-9b41-4182-2fe6-e2f416834483) |

| Published declaration | SHA-256 |
| --- | --- |
| `keep-project-version` | `96609d0cf00e519cf82a1735efbb62bd4c1a98d0969aed7b9a6c4398c8cfcbf9` |
| `open-project-version` | `8843cf2a2eca890a3d8ccd39d746bf3eade1e9aa46ecb48015f13d7680f97fa6` |
| `arrange-my-projects` | `be60ae6fdc8b042f68324c326db3b57ae8c6a99066700773394d94595e6e2d88` |

Each selected document equals the reviewed one, member for member, and its text hashes to the digest above.

## Fresh runs in Maintenance

These used test projects made for checks.

| What was sent | Run | Outcome |
| --- | --- | --- |
| A first version | [118c401d](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=118c401d-466f-4c8a-5e90-13b494d3786f) | `KEPT`, version 1 |
| One changed file | [eb160437](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=eb160437-719a-21d3-5faa-7706834078dc) | `KEPT`, version 2, one file added |
| The same save again | [46078472](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=46078472-0216-993b-c0ce-40a0d824e00f) | `KEPT`, nothing added |
| A save from an older version | [1e268e87](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=1e268e87-d656-e703-c062-747d3c824b2d) | `MOVED`. The project stayed at version 2 |
| A file MongoDB doesn't hold | [a9398444](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=a9398444-9f99-7cb8-9f90-2369a9656451) | `INCOMPLETE`, with its path |
| A digest that isn't the text's | [72d4af44](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=72d4af44-44a3-df5b-bc16-84b1ca7ef314) | `REFUSED` |
| Eight files, 358 KB | [d92761fc](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=d92761fc-473f-ccb6-d83b-d603bb90a873) | `KEPT` |
| The current version opened | [d35f6a9b](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=d35f6a9b-4bff-564b-39eb-91eb872d52ea) | `OPENED`, with the exact text and line endings |
| The versions listed | [e8a8ebea](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=e8a8ebea-fb83-c7c0-2e25-3e0b9dfa57ad) | `LISTED` |
| A blank name | [bdd0029e](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=bdd0029e-d42c-e633-0ab0-a585814542bb) | `REFUSED` |
| Two changes sent at the same moment | [05677ceb](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=05677ceb-9f15-597e-1c39-43b5be873824) and [bc8a3bf6](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=bc8a3bf6-2d02-fa7a-1d0c-f71d26a177e2) | Both `KEPT` |

## The first consumer

The consumer is Project code. [Keep and open my project's versions](../../live-circuit/circuit/agent/frontend/data/interface/hold-project-versions.v1.feature)
decides when a version is kept, what is sent and what opens. [Find my projects as I left them](../../live-circuit/circuit/agent/frontend/data/interface/hold-project-list.v1.feature)
now keeps each change with `arrange-my-projects`. Both were pressed in the signed-in app on staging before their release, with the
new page served to one tab.

| Press | Runs | What was seen |
| --- | --- | --- |
| A change saved, then a pause | [f496c414](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=f496c414-44f2-0745-d7f6-9000a5042017), [1ef50b8f](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=1ef50b8f-7f80-6022-7f90-bc0f88912f26) | Versions 2 and 3. The three changed files were sent, and all nine matched the project |
| **Versions** | None | The versions with their times, in 6 seconds |
| **Open** on version 2 | [53654e9c](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=53654e9c-ae9e-41ca-e155-57bba55b8719) | Its three files saved in the project, with **Undo** beside it, after 66 seconds |
| **Open** with changes in no version | [bc86bdb9](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=bc86bdb9-034d-4977-1119-0e5e0dc11dd0), [f676aa46](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=f676aa46-1a5d-2ea1-49db-4a6416388da1) | Version 4 kept first, then the other opened |
| A change taken back before the pause | None | Nothing sent |
| A device that knew less than MongoDB | [b53c8529](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=b53c8529-5dc2-f524-4f5e-590930091415), [a46135d7](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=a46135d7-2fb9-675d-1982-5e603e89e35a), [a3f90242](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=a3f90242-a00e-f5ee-2d29-9e82f2e19c31) | `INCOMPLETE`, then `MOVED`, then `KEPT` |
| Two projects archived, then restored | [ca3bf1b7](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=ca3bf1b7-b78c-dda9-5fc1-ca61b76131bd), [bf780edd](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=bf780edd-8a03-74c8-5f22-e64f8f2fa1a5) | The list changed at once. The runs took 19 and 32 seconds |

What was said of 28 projects moved from `keep-project-list` in one run, [645e11f5](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=645e11f5-23b4-4d04-af0f-4cd6566e0cdc).
`keep-project-list` stays declared. Nothing in Project code calls it any more.

## What isn't established

- **Speed.** Keeping a version took 14 to 59 seconds, and opening or listing them 22 to 63. The steps themselves take 3 to 8
  seconds. Most of the rest is waiting for a turn, and the host recording each step's evidence after the last one. The page keeps versions in the background
  for that reason.
- **Two people at once.** The person is found from the runs under way, so the capability refuses when two people run it at
  the same moment. That refusal is held by a case and hasn't been seen live.
- **Another machine.** Versions were opened in the same browser. A second computer hasn't been tried.
- **Reported digests.** The read of a selected document reports a digest that differs from the published one
  (`7b5ef993…`, `3ce4963b…` and `3f9c0e0a…`), though the document is the same. The reason isn't known.
- **Bound features.** No published read carries the feature text the estate holds. The receipts say `COMMITTED`.
- **Kept traces.** In a kept run, a step that names its own working values can show them as empty in the trace. The
  answers are right.

**To recover.** Take the page back to the revision before it read these capabilities. Its saves were never changed, and
its list reads `keep-project-list` again as it stood at the move. What was said since stays in MongoDB. The capabilities can stay: nothing else calls them. To withdraw the
providers too, bind `run-declared-graph-execute` back to the digest above, if nothing was bound to it since.
