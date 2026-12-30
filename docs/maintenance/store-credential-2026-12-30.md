# Store Credential repair on staging

**30 December 2026 · `sidefx:capabilities` · `store-credential`**

[Maintenance lifecycle](estate-capability-lifecycle.md) ·
[Store Credential in Project code](https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project&project=ef8865d3-7739-ce54-4f18-63c01aa442d6&view=assembly) ·
[Prepare Vault Repair in Project code](https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project&project=44b53073-3cac-9f94-71df-e73510b5804b&view=assembly) ·
[Maintenance](https://sidefx-web-staging.azurewebsites.net/circuit/maintenance?open=store-credential&namespace=sidefx%3Acapabilities&scenario=store-credential)

The caller wanted to submit a flat credential file and receive a receipt without
the secret. On the final revision both the flat request and the existing v1
envelope reached `CREDENTIAL_STORED`. Empty and mixed input stopped before the
vault read. The evidence below records the staging revision tested that day.
Project links open saved work, which can change. Run links identify retained
evidence and require authorized access.

## Find the first wrong input

The [original declaration](https://sidefx-web-staging.azurewebsites.net/circuit/explorer?run=c2f0903c-02df-6476-4a5b-c7db2513f9e3)
required `contractId` and `payload`. The seal provider read `referenceName` and
`secret` from the payload in the context supplied by the vault read. A caller
putting those fields at the top level saw a null `chars` error at seal.

The operator authorized isolated staging tests, publication and activation.
The tests held a dedicated reference and a public marker constant. Only the
envelope changed. They reproduced the reported shape without using the person's
credential. The runs containing actual user input are deliberately excluded.

| Test | What the live trace showed | Decision |
| --- | --- | --- |
| [Flat request](https://sidefx-web-staging.azurewebsites.net/circuit/explorer?run=cf308c53-676f-d6c2-5a9a-9a120ec40c95) | Vault read succeeded at cursor 10. Seal failed at 12. | Inspect how the input reaches seal. |
| [Wrapped control](https://sidefx-web-staging.azurewebsites.net/circuit/explorer?run=6505f061-4666-f5a7-87c5-664370bc11d5) | Read, seal and write succeeded. The receipt arrived at 14. | Preserve the working providers and their receipt. Accept both request forms at entry. |

## Restore the promise in Project code

The existing feature did not describe credential storage. The repair used a
saved Build project with restored Gherkin and the selected estate declaration
as its baseline. This record establishes the saved project and compiler results.
It does not establish which import control populated the project.

In **Store Credential**, open `features/store-credential.feature`. Follow the
three scenario tags to the circuit, saved bindings and `fixtures/store-credential.json`.

| Scenario | Cases | Independent expectation |
| --- | --- | --- |
| `flat` | The reported file shape with a nonsecret marker | Reach the write and return the same receipt fields as the working control. |
| `wrapped` | Existing v1 envelope | Keep the successful result contract. |
| `reject` | Missing secret, mixed forms, blank reference, empty secret, wrong envelope and no fields | Reject with no vault read, seal or write. |

The [feature compiler](https://sidefx-web-staging.azurewebsites.net/circuit/explorer?run=4e6c9571-a2f6-3490-00e3-cf7df3288293)
returned `COMPILED`. All eight project fixtures held. The six invalid cases
skipped all three vault operations. Coverage found no gaps in the declared
outcome decisions. This left an important question for live acceptance. Would
the estate stop the provider sequence where the project skipped its steps?

**Prepare Vault Repair** was a separate SEJ project. The
[compiler receipt](https://sidefx-web-staging.azurewebsites.net/circuit/explorer?run=b919b346-11f7-06df-8c24-03837e0305f5)
identifies its final feature. The project bound `read-declared-capability-document`
to read the declaration. Its rules
checked the expected document, source digests and ordered operation IDs.
A missing authority produced no change requests. A matching preview returned
the document digest and separate publication, activation and feature payloads.
The helper did not write the estate. Its saved revision expects the historical
base and should refuse a different one.

## Why the first two attempts were insufficient

Each publication and activation was a separate **Run it** on
`apply-declared-change` in Maintenance. The full run IDs are in the links.
The digests below are abbreviated for comparison.

| Document | Publication | Activation | What happened next |
| --- | --- | --- | --- |
| Input check `fdc5c462…` | [04d01911](https://sidefx-web-staging.azurewebsites.net/circuit/explorer?run=04d01911-5aed-a22d-0ccd-030db4a4205d) | [bbeefd8c](https://sidefx-web-staging.azurewebsites.net/circuit/explorer?run=bbeefd8c-557a-b326-3ae6-e357940aff24) | [Flat succeeded](https://sidefx-web-staging.azurewebsites.net/circuit/explorer?run=ec244d8c-3a71-1fac-600d-5ca4b4649e97). [Empty input](https://sidefx-web-staging.azurewebsites.net/circuit/explorer?run=97732e53-9ca0-4e58-47f4-e73e65761ab1) reported rejection at 122, read the vault at 124 and failed at seal at 126. |
| Separate routes `cb7a7e2e…` | [b9b38103](https://sidefx-web-staging.azurewebsites.net/circuit/explorer?run=b9b38103-9bfa-8abf-cbb9-cce88ecf4252) | [a382f9ff](https://sidefx-web-staging.azurewebsites.net/circuit/explorer?run=a382f9ff-4c77-b0fc-a990-765a035fe625) | The [flat probe](https://sidefx-web-staging.azurewebsites.net/circuit/explorer?run=addf6fe0-7e43-2b8e-9be4-8cc9403848b6) returned intermediate `READY` with the public marker. No write ran. Live use was paused. |
| Restored `fdc5c462…` | Reused the published document | [1d758ecd](https://sidefx-web-staging.azurewebsites.net/circuit/explorer?run=1d758ecd-4eec-24e8-1f42-39320c380490) | The [control](https://sidefx-web-staging.azurewebsites.net/circuit/explorer?run=5dc18ed4-1899-7d20-45fd-70fab05a7b85) returned a safe receipt again. The invalid-input defect remained. |
| Explicit refusal `3d9d4e73…` | [71d3c1dd](https://sidefx-web-staging.azurewebsites.net/circuit/explorer?run=71d3c1dd-6986-cd03-d496-112cd0d52943) | [4e6cf622](https://sidefx-web-staging.azurewebsites.net/circuit/explorer?run=4e6cf622-c0d9-9d0a-2a7b-ebb92a23cf0c) | The [selected document](https://sidefx-web-staging.azurewebsites.net/circuit/explorer?run=ad08f392-b646-2978-554b-9f281b2c3eb1) matched the published digest and retained both the three native vault bindings and the original result contract. |

After restoration the [document reader](https://sidefx-web-staging.azurewebsites.net/circuit/explorer?run=a9b6dbdc-7114-c398-f338-8f01d3bed9a6)
still returned the routed document. The operations read and live control showed
the restored four-step root. The final preparation used the exact document
returned by the reader and checked the three original bindings against the
known working path. This discrepancy is why the lifecycle calls for comparing
the document, selected operations and a fresh run.

## What finally held

The final declaration used one terminal scenario. The generated `checked`
operation normalized a complete request into the existing payload shape. Its
invalid branch used the SEJ `refuse` operator with code `CREDENTIAL_STORE_REJECTED`.
The valid path continued through `vault → seal → write`. Only the write supplied
the success receipt. The checked request remained internal.

| Fresh run | Surface | Observed result |
| --- | --- | --- |
| [Empty](https://sidefx-web-staging.azurewebsites.net/circuit/explorer?run=e162141f-89ee-0d4b-0bd4-7ab0897990d9) | Maintenance, **Run it** | The run ended in failure with the rejection code at the check. Only one of four steps ran. |
| [Flat](https://sidefx-web-staging.azurewebsites.net/circuit/explorer?run=7f69af15-1921-a7fa-96bb-5331cc3ca9b0) | Installed CLI | The check, read, seal and write completed at cursors 74, 76, 78 and 80. The caller received `CREDENTIAL_STORED`. |
| [Wrapped](https://sidefx-web-staging.azurewebsites.net/circuit/explorer?run=f037d067-3ed4-b1dd-7c22-4174f06c76b8) | Installed CLI | The existing request reached the same success at cursor 116. |
| [Mixed](https://sidefx-web-staging.azurewebsites.net/circuit/explorer?run=e15aec0a-68e6-8dec-16f6-23feab62ff72) | Installed CLI | The caller received `CREDENTIAL_STORE_REJECTED`. The trace stopped at the check. |

Both successful receipts named the isolated reference and entry. The marker
was absent from the responses and the complete retained event sets. The checks
examined the evidence independently of the receipt's `nonDisclosureVerified` flag.
The four live cases and the eight project fixtures answer different questions.

## Revision record and limits

| Item | SHA-256 |
| --- | --- |
| Original document | `235e7755de7421497506a84e9ff84a13bf03b69ffab5ba0f6cafdee7d4f0e641` |
| Store Credential feature | `0ca4f6eb8fd3a33c4cd4b503fec79ae16c5fbe268557d762096c577d9ea6d505` |
| Generated project circuit, canonical JSON | `c8378ea9444a99f42513501497d36a6a33ba009a3f5e7ecef3722d9abc1f8682` |
| Final Prepare Vault Repair feature | `c60b7f6c5d4ea4fe8b8bb549e6e7011287ef509fe21a820e872a425331c65901` |
| Published and selected document | `3d9d4e7326926af2f87ba1e588da4a876c99db137035ddbcae056e64b583b6a2` |

The [feature change](https://sidefx-web-staging.azurewebsites.net/circuit/explorer?run=382b6fcd-ae74-b843-7061-8817920ad03f)
committed separately. The published feature read matched the saved text exactly.
Maintenance still reported a missing spec and listed three scenarios while the
selected document contained one. Its form offered no input fields. Populated
acceptance therefore used the installed CLI. The UI discrepancies remained open.

The tests did not use a real credential, verify rotation or downstream database
access, exercise a sealed vault live, or establish a saved parent and child
fixture replay in Maintenance. A previous alternate field name had allowed a
value into retained evidence. Use only the declared `secret` field for the
private value. Historical disclosure and rotation require separate handling.
