# Contract uses on staging

**30 December 2026 · `sidefx:capabilities` · `find-contract-uses`, and `keep-project-version` revised**

[How to see what uses a contract](../coding-agent/projects/README.md#see-what-uses-a-contract) ·
[The MongoDB pilot](../mongodb/SideFX-MongoDB-Pilot.md) ·
[Project versions, the release before this one](project-versions-2026-12-30.md) ·
[Find Contract Uses](https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project&project=62ac438f-9063-27fc-1e1c-dd4ca27e0f0c&view=assembly) ·
[Keep Project Version](https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project&project=ae8daf48-d189-99b5-1903-4105ddcd0d3f&view=assembly) ·
[Project Store Providers](https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project&project=1e680c6c-3bdc-3e41-1764-5cecd876fe52&view=assembly)

This is the ontology step of the [MongoDB pilot](../mongodb/intent.md), for a person's own projects. An engineer can now
see what uses a contract before changing it: the circuits that take or return it, the ones that reach it through a call,
and the fixtures to run again. Each version kept from now on holds those uses, so other projects can be searched without
reading their files. The API catalogue, the API host and the runtime kernel are unchanged.

| Capability | What it does | In Maintenance |
| --- | --- | --- |
| `find-contract-uses` | Finds a contract in the versions of a person's projects, and says which projects have no uses kept | [find-contract-uses](https://sidefx-web-staging.azurewebsites.net/circuit/maintenance?open=find-contract-uses&namespace=sidefx%3Acapabilities) |
| `keep-project-version` | As before. When the uses are sent with a version, it checks and keeps them too | [keep-project-version](https://sidefx-web-staging.azurewebsites.net/circuit/maintenance?open=keep-project-version&namespace=sidefx%3Acapabilities) |

**One new collection.** `contract_edges` holds one document for each person, project and branch: the version it was read
from, the rule that read it, how much the files leave open, and every use with its file, digest and line. It is replaced whole.
It can be deleted and built again from the versions.

**What makes a use hold.** The page reads the uses from the project's files. The provider keeps them only when the project
still stands at that version, and it finds each file, digest and place in the documents it already holds. If any one of them
is wrong, none is kept, and the version is kept without them.

## Source and cases

| Feature | Compiled in | Cases held in Project code |
| --- | --- | --- |
| [find-contract-uses.feature](../../tools/page-circuits/features/find-contract-uses.feature) | [66d99977](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=66d99977-60a6-197e-7a1d-f8e7f761855f) | 5 of 5 |
| [keep-project-version.feature](../../tools/page-circuits/features/keep-project-version.feature) | [27b1aa32](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=27b1aa32-c136-1f3c-d7ff-4d2cb97e5dd1) | 17 of 17 |
| [mongodb-project-providers.feature](../../tools/page-circuits/features/mongodb-project-providers.feature), which writes the providers' declarations | [1902a6ed](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=1902a6ed-0000-ee32-eeed-ef3b7e884b2e) | 9 of 9 |
| [prepare-capability-declaration.feature](../../live-circuit/circuit/agent/frontend/data/interface/prepare-capability-declaration.feature) | [36a63948](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=36a63948-cc9e-0c83-1b49-a9c1bcdda09c) | 8 of 8 |

In Project code, every provider of the first two is bound to its declaration in the estate, and their cases ran after that.
The shared engine's coverage rule, run locally, finds no gap and no unbounded input in any of the four.

The answers in the first two features' cases came from the providers' own code on MongoDB 8.0. The released declarations of
all four capabilities over MongoDB were then run on the same 43 cases as the circuits they came from, and all 43 ended the same.

**The pilot's first question.** Which scenarios take or return `job-market-intelligence-adapter-record.v1`? On the pilot's own
sample, on MongoDB 8.0, the answer is four circuits, eight uses and five fixtures, as the pilot expects. The whole sample holds 69 uses.
They were kept in 27 to 43 ms and found in 16 to 28 ms. Without the kept uses, the answer is "not known", never "none".

## Providers

| Provider | Review | Library | Port | Identity, by digest | Binding |
| --- | --- | --- | --- | --- | --- |
| `sfx-mongodb-project-relate-port.v1`, new | [99a785fb](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=99a785fb-ca23-5aa5-a159-0c554202e1aa) | [74078c99](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=74078c99-1c9a-7c17-ea1f-d9e3a238825e) | [f69f542b](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=f69f542b-6d97-aa6d-385d-7eb25165a94f) | [f5c41a17](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=f5c41a17-4241-11cd-b879-082c2d552e7f) `30cb0f5f…` | [02859f6b](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=02859f6b-ea7c-c51c-c4f3-99be5c338c52) |
| `sfx-mongodb-project-uses-port.v1`, new | [55847cd1](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=55847cd1-333e-39e1-2cac-9891d9e00560) | [03460671](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=03460671-705a-6b0c-5823-25e4d1628bb0) | [3c70615d](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=3c70615d-ad0e-086d-3aab-50363fc0547a) | [ae518da4](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=ae518da4-9f08-82ed-0f09-20d23b035041) `3f3318cc…` | [8a49d7f5](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=8a49d7f5-3b8b-c114-cdd2-e2ca81eb7c5b) |
| `sfx-mongodb-project-caller-port.v1`, revised | [b751c93b](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=b751c93b-199f-ab44-7a3d-7e7f67d125e2) | [647ac250](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=647ac250-453e-f944-fc03-8e6069e45be6) | [f394a21d](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=f394a21d-9f86-695e-6af7-bae02fa3db79) | [160f8154](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=160f8154-dbe5-7db8-9e68-65dfe7d8ba05) `f9c22a90…`, from `a4918c94…` | [eeba78bf](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=eeba78bf-dad0-ccba-102b-d9410f35d08e) |

The caller finds the person running a capability. It named the three capabilities it served, so a fourth would have needed a
revision each time. It now accepts any capability ID of a safe shape. `author-provider` reviewed it whole. It was not reviewed
against the declaration it replaces, because no published read returns that one. Its identity change named the digest it replaced.

| `run-declared-graph-execute` | SHA-256 | Providers |
| --- | --- | --- |
| Before the three, the point to recover to | `1bb5fc018616de125cc64d0584caaf6cf9042183e98322ed0296c0783130eb47` | 91 |
| With the revised caller | `40ea904e7f225497f38a6e285fb4c52ddc27af756d945a9c421212890b3ed52a` | 91 |
| After them | `e225f49166c09ce481cf207471891a38a85f37809053ee1466c4be2a469b6137` | 93 |

`open-project-version` was run straight after the caller changed and listed the versions as before,
in [098b362e](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=098b362e-1d48-254e-6e92-e1326cd78ad8).

## Release

`find-contract-uses` was unused before its first publication. Every change answered `COMMITTED`.

| Capability | Publish | Activate | Bind the feature | Selected document, read back |
| --- | --- | --- | --- | --- |
| `keep-project-version` | [f76696ef](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=f76696ef-f44b-6288-9fba-b28b41fd17f5) | [df85b420](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=df85b420-99d7-81ee-5d36-f561ff9a9183) | [e80875e3](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=e80875e3-d776-31fa-2dce-bed2b78d0d31) | [7a681995](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=7a681995-b171-994c-cc03-bf4136327b06) |
| `find-contract-uses` | [d4b6bbf4](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=d4b6bbf4-4f6f-0bf7-7c30-28b7f7e0fbbe) | [b577f35d](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=b577f35d-1680-0a7c-bf23-bb6e3e9a2bd6) | [35efd699](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=35efd699-82ef-8c7e-08fd-792d9f285fb4) | [48c358bb](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=48c358bb-3c82-92f4-12eb-95df6200027e) |

| Published declaration | SHA-256 | It replaces |
| --- | --- | --- |
| `keep-project-version` | `f7904cef2ffaaaaef4994717e9b202dc8e95623caf5a2521fdf5ee6ff3dc16a4` | `96609d0cf00e519cf82a1735efbb62bd4c1a98d0969aed7b9a6c4398c8cfcbf9` |
| `find-contract-uses` | `f008ca677752fd6a943211868dcae14da46fa021d58a085e9e9aa06dd706e057` | None |

`find-contract-uses` was released again on 31 December with its wording corrected, as
[the first release sent from Project code](release-project-2026-12-30.md#the-first-release-sent-with-it). It decides nothing differently.

Each selected document equals the reviewed one, member for member. The page of the release before this one can keep using
`keep-project-version`: when no uses are sent, its answer has the same members as before.

## Live runs

All of these used test projects made for checks.

| What was sent | Run | Outcome |
| --- | --- | --- |
| A contract, before any project had its uses kept | [ceaff92a](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=ceaff92a-83af-7c43-71cd-9865cc495829) | `NOT_USED`, with every project marked as not known |
| A version with its five uses | [7d22aae7](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=7d22aae7-9cfb-8265-3585-d3618417b715) | `KEPT`, and the uses kept |
| The contract that version takes | [5b2e90c0](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=5b2e90c0-c569-230e-f312-edf70e6e450e) | `FOUND`, with the file and line |
| A version with one use at a line that doesn't say it | [66c69e0c](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=66c69e0c-d070-b546-d3a7-a568b52d70af) | The version `KEPT`, its uses refused with `PROJECT_USE_NOT_AS_SAID` |
| The same contract after that | [46a16485](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=46a16485-cf95-5930-8a8d-acd2df1133af) | `NOT_USED`, with that project marked as not known. The uses of the version before were not used for it |
| The next version, with its uses | [f890c38a](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=f890c38a-9b87-ffb9-5652-e1f41a710c00) | `KEPT`, and the uses kept |
| The same contract again | [3276cd36](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=3276cd36-ccea-896c-7c84-54f399a34997) | `FOUND`, at the new version |

## The first consumer

The consumer is Project code. [Find which circuits use each contract](../../live-circuit/circuit/agent/frontend/data/interface/relate-project-files.v1.feature)
reads the uses from a project's files. [Review a contract before I change it](../../live-circuit/circuit/agent/frontend/data/interface/review-contract.v1.feature)
decides what is shown. Both were pressed in the signed-in app on staging before their release, with the new page served to one tab.

| Press | Runs | What was seen |
| --- | --- | --- |
| **Contracts** | None | The contracts of the project, in under a second |
| A contract, then a place that uses it | None | The file open at the line that says it |
| **In my other projects**, for a contract another project takes | [ac26ade9](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=ac26ade9-a0e7-d727-61ab-026728e686dc) | *Start check · api*, version 1, *check-public-inventory takes it* |
| The same, for a contract nothing else uses | [f94a7701](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=f94a7701-739a-aa90-a2a1-ddf310848dac) | *None of your other projects uses it.* |
| The same, where the other project has no version | [bd7995ea](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=bd7995ea-7007-ae3b-133b-b476e5e3bb04) | Its use, *as it was saved at 9:56 PM* |
| The same, where the other project can't be read | [2a68cf85](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=2a68cf85-835b-64f9-5634-2c6ece8bd445) | One project counted as not known |
| The same, over a whole list of 126 projects | [dbc1822e](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=dbc1822e-5e10-3fa3-37e6-6d5132015372) | The first use after 13 seconds, and all of them after 5 minutes 53 seconds. Three couldn't be read |

## What isn't established

- **The whole estate.** This covers a person's own projects. No published read returns the estate's relationships, so a
  capability that uses a contract and is in none of the person's projects isn't found.
- **Speed on a long list.** A project with no uses kept is read whole, and that is what takes minutes. Each version kept
  takes one project off that list. Nothing keeps a version of a project that nobody changes.
- **Very large projects.** A record holds 5,000 uses. A project with more is kept without them, and is read as it is saved.
- **Calls chosen while a circuit runs.** They are named under **Not known**. What they reach isn't guessed.
- **Two people at once.** As in the release before this one, a run is refused when two people run the same capability at the same
  moment. A case holds that. It hasn't been seen live.
- **MongoDB not answering.** Its case is the kernel's run on the answer the provider gave without a database.
- **Bound features.** No published read carries the feature text the estate holds. The receipts say `COMMITTED`.

**To recover.** Take the page back to the revision before it sent uses, then activate the `keep-project-version` declaration it
replaced. The page of that revision never calls `find-contract-uses`, so it can stay. To withdraw the providers too, bind
`run-declared-graph-execute` back to the digest above, if nothing was bound to it since. `contract_edges` can stay or be
deleted: no version needs it.
