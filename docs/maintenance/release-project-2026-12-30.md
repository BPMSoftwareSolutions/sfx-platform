# Release my project, from Project code

**30 and 31 December 2026 · Project code · `release-project.v1`**

[How to release a project](../coding-agent/projects/README.md#release-a-project-to-the-estate) ·
[Release Project](https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project&project=a07c76ed-2de5-1c6d-042d-52f2d96a014b&view=assembly) ·
[Prepare Capability Declaration](https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project&project=487aa7bf-abc1-1cee-d78a-a693cade7f26&view=assembly) ·
[Contract uses, the release it was measured against](contract-uses-2026-12-30.md)

The releases of 30 December were sent one change at a time in Maintenance. An engineer opened a form for each one, pasted a
prepared request, waited, copied a digest from the answer into the next request, and read the result back. The last release took
18 changes and about 15 minutes. **Release** in Project code now does this on two presses, **Publish** and **Activate**.

It is a circuit of the page. Nothing was declared in the estate for it, and the API catalogue, the API host and the runtime
kernel are unchanged. Each change is still its own run of `apply-declared-change` or `author-provider`, under the person's own
sign-in, with its own receipt.

## What it does

| Change | What it sends | Sent by |
| --- | --- | --- |
| Review | The provider's proposal, to `author-provider` | Publish |
| Library, port, provider | The provider's declarations. The provider names the digests of the two before it | Publish |
| Declaration | The capability's document | Publish |
| Binding | The provider, bound to the run that will use it | Activate |
| Selection, feature | The published document and its canonical feature | Activate |

**How it knows what was sent.** A kept run holds the digest of its whole input. The circuit writes each change again from the
saved project and compares digests. The same digest means the same change, so it is shown as applied and isn't sent twice.
This works on any device, because the receipts are read from the estate and not from the page.

**When it sends nothing.** A case fails, the project has no case, an input reaches no outcome, a change is still being applied,
or something the person didn't release stands under the ID. It stops at the first change that isn't applied.

## Source and cases

| Feature | Compiled in | Cases held in Project code |
| --- | --- | --- |
| [release-project.v1.feature](../../live-circuit/circuit/agent/frontend/data/interface/release-project.v1.feature) | [2c2f1e82](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=2c2f1e82-193c-294d-3544-99e99bd17611) | 23 of 23 |
| [prepare-capability-declaration.feature](../../live-circuit/circuit/agent/frontend/data/interface/prepare-capability-declaration.feature) | [1b581a2c](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=1b581a2c-dd3c-7bbf-43da-0fbecc1e5899) | 8 of 8 |

Each case is one turn of a release made on staging, answered by the receipts those runs kept. Replayed through the circuit, the
three capability releases and all six providers give the same changes, in the same order, with the same digests as were sent.

## Live looks

These were pressed in the signed-in app on staging, with the new page served to one tab. A look sends no change.

| Project | What was seen | Time |
| --- | --- | --- |
| *Find Contract Uses*, as released | Everything applied, each change opening its run | 45 seconds the first time on the device, then 11 to 14 |
| *Project Store Providers* | All 30 changes of six providers applied | 2 to 4 seconds |
| *Keep Project Version*, *Open Project Version*, *Arrange My Projects* | Everything applied | About 14 seconds each |
| *Find Contract Uses*, after its wording was corrected | Three changes to send: one on Publish, two on Activate | 11 seconds |
| *Prepare Capability Declaration* | It calls a provider that a release can't bind yet | |
| A test project with no case | It has no case yet, so nothing is sent | |

## The first release sent with it

On 31 December the corrected wording of `find-contract-uses` was released to staging on two presses. Every change answered `COMMITTED`.

| Change | Run | Digest |
| --- | --- | --- |
| Declaration | [dd88e599](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=dd88e599-f274-853c-4edb-3f44ed18c9c0) | `sha256:7d7e6bdb0870cb21d72d61e16ade2e6779b98f3ad2a6c001ee6a23899315af0b` |
| Selection | [522381d2](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=522381d2-fbc6-f1fc-7ba2-cc72e1fa5da4) | `sha256:ebe9b0f13c701d31c5ea8b9a6a41eb4404aab11e90cdbcc8e21c80e28a4e6aea` |
| Feature | [6cb1f4fd](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=6cb1f4fd-af7b-f0e3-dbb8-e91bf4961a90) | None is given for a feature |

| Press | Time | What it did |
| --- | --- | --- |
| **Publish 1 change** | 15 seconds | Ran the cases, then sent the declaration |
| **Activate 2 changes** | 46 seconds | Ran the cases, sent the selection and the feature, then read back what the estate runs, in [2d114d04](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=2d114d04-22c9-c036-95fa-3c08fbdb38b2) |

The selected document was `04f9aeda…` before, read in [5c4ce403](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=5c4ce403-7971-67ab-2c65-8f810a85c60b). That is the one to go back to. After the release,
**In my other projects** ran the new revision from Project code and answered `FOUND`, in [93df72e3](https://sidefx-web-staging.azurewebsites.net/circuit/run-analysis?run=93df72e3-9447-2e83-18b8-34c3e90aa33d).

**How much time it saves.** Three changes took 61 seconds, and each change's own run takes about 15 of them. At that rate, the 18 changes that
took about 15 minutes by hand would take about 5. That is an estimate, and it misses the target of 3 minutes. The changes are sent one at a time, so
the next saving is to send the ones that don't depend on each other together.

**What the first release corrected.** A change that was just sent showed no digest until the next look, so the copied table had gaps. Looking
again after Publish said nothing had been sent. Both are fixed, and two cases now hold the digest.

## What isn't established

- **Sending while the API host is down.** The host stopped answering for about five minutes, some four minutes after this release ended. Its cause
  isn't known. The release was still selected when it came back. A change that is cut off that way hasn't been seen.
- **Sending a provider's changes from the window.** Their order and digests are proved by cases and by the look above. No provider
  needed a change, so none was sent.
- **A refusal, live.** Its case is a change the estate really refused on staging. No change was sent to be refused on purpose.
- **A circuit that calls providers.** The declaration is written for one decision, or for the document store's four providers.
  The window says so for any other circuit.
- **Two people releasing the same capability at once.** Each sees only their own receipts. The second is told that something they
  didn't release stands under the ID.
