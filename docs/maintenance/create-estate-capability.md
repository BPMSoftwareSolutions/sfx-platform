# Create an estate capability from scratch in Project code
[Create a new project](https://sidefx-web-staging.azurewebsites.net/circuit/agent?frontend=project)

Start here when a caller needs behavior the estate does not yet provide. If a
capability already owns the promise, use [Maintain an estate capability](estate-capability-lifecycle.md)
to preserve its identity, callers and evidence.

For a first release you can inspect in staging, follow
[MongoDB Document Store](mongodb-document-store-2026-12-30.md).
It adds physical providers with `author-provider`, publishes and activates two
estate declarations and verifies the same document on three fresh traces.

This guide builds one decision a caller can use. It follows the
[Project code contract](../sla/product-contract.md#project-code-independence)
and the [authoring SLA](../sla/authoring-sla.md#authoring-invariants).
The exercise uses no private input or external writes. Creating a saved project,
running estate providers and publishing a declaration are separate actions.
Use the environment and authority the operator provides.

## 1. Decide what the caller needs

Before opening the editor, settle the input, event, observable outcome and side
effects. Search Maintenance by responsibility as well as by name. Check existing
contracts for a match. Record the intended namespace, capability ID, caller and
owner. A lookup error leaves availability unknown. Recheck the ID before first
publication so another engineer's new declaration cannot be overwritten.

**Exercise.** A customer wants to know whether an order can be collected now.
The caller already knows the order and desk states. The capability decides the
answer without querying a database, reserving an order or changing its state.
If the order is still being prepared, that fact takes precedence over desk hours.
The fourth row below distinguishes that rule from checking desk hours first.

| Order | Desk | Expected outcome | What the customer learns |
| --- | --- | --- | --- |
| Ready | Open | `COLLECT_NOW` | The order can be collected. |
| Ready | Closed | `DESK_CLOSED` | The order is ready and the desk must reopen. |
| Preparing | Open | `NOT_READY` | The order is still being prepared. |
| Preparing | Closed | `NOT_READY` | The order is still being prepared, regardless of desk hours. |

The matrix is the reviewer's expectation. Write it before writing the decision.
The names in this exercise are illustrative. No shared identity is reserved.

## 2. Open a new Build project

1. Sign in, open **Coding agent → Project code → New project**, name the project
   and choose **New software**. Select **API** for this structured request and
   response. Press **Create**. The [start scenario](../../live-circuit/circuit/agent/frontend/data/interface/start-project.v1.feature)
   opens **Build** with the project's manifest.
2. Choose **New feature**. Use one canonical feature for the experience. The
   project name identifies the workspace. The `@capability` tag identifies the
   behavior, and the contract IDs version the caller's request and result.
3. Write the input fields and their schemas, then the event, outcomes, decision
   conditions and provider rows. Give every scenario an ID and name the providers
   it exercises. Keep the clauses in language the caller recognizes.

Choosing **API** here describes how the project is used. It creates no public
endpoint and grants no permission to change the estate.

## 3. Write the canonical feature

The following self-contained teaching example belongs in the feature editor.
Its `answer` step uses the declared transformation port. The `#@rule` expresses
the decision once and the `decided by` column maps its result to each outcome.
The closed input schemas keep the four combinations explicit.

```gherkin
@capability:decide-order-pickup
Feature: Find out whether I can collect an order
  As a customer
  I want to know whether I can collect my order now
  So that I can decide when to go to the desk.

  Background:
    Given the input decide-order-pickup-request.v1
      | field | type   | what it is      | schema                                          |
      | order | string | The order state | {"type":"string","enum":["PREPARING","READY"]}   |
      | desk  | string | The desk state  | {"type":"string","enum":["OPEN","CLOSED"]}       |
    When I ask whether I can collect my order
    Then it ends at one of its outcomes in decide-order-pickup-result.v1
      | outcome     | classification | what it means              | decided by                          |
      | COLLECT_NOW | success        | I can collect my order.    | answer.status is "COLLECT_NOW"      |
      | DESK_CLOSED | failure        | The desk is closed.        | answer.status is "DESK_CLOSED"      |
      | NOT_READY   | failure        | My order is being prepared. | answer.status is "NOT_READY"       |
    And it calls its providers
      | step   | provider                             | kind     | takes       | spec                                 | what it is asked for |
      | answer | sda-authority-transformation-port.v1 | platform | order, desk | sda-authority-transformation-port.v1 | Decide whether I can collect my order now. |

  @scenario:collect @providers:sda-authority-transformation-port.v1
  Scenario: Collect a ready order from an open desk
    Given my order is ready and the desk is open
    When I ask whether I can collect my order
    Then I can collect it now

    Examples: the fixtures that prove it
      | fixture             |
      | Ready and open      |

  @scenario:closed @providers:sda-authority-transformation-port.v1
  Scenario: Wait for the desk to reopen
    Given my order is ready and the desk is closed
    When I ask whether I can collect my order
    Then I need to wait for the desk to reopen

    Examples: the fixtures that prove it
      | fixture             |
      | Ready and closed    |

  @scenario:preparing @providers:sda-authority-transformation-port.v1
  Scenario: Wait for the order to be ready
    Given my order is still being prepared
    When I ask whether I can collect my order
    Then I need to wait for the order to be ready

    Examples: the fixtures that prove it
      | fixture              |
      | Preparing and open   |
      | Preparing and closed |

  #@rule answer = {contractId:"decide-order-pickup-result.v1",status:if(equals(order,"READY"),if(equals(desk,"OPEN"),"COLLECT_NOW","DESK_CLOSED"),"NOT_READY")}
  #@answer {"type":"object","additionalProperties":false,"required":["contractId","status"],"properties":{"contractId":{"const":"decide-order-pickup-result.v1"},"status":{"enum":["COLLECT_NOW","DESK_CLOSED","NOT_READY"]}}}
```

The classification here answers whether the customer can collect the order.
The two negative decisions are expected business outcomes. A missing field or
an unknown state is a request contract violation. Test that distinction at the
actual admission boundary before claiming invalid input is rejected.

## 4. Compile and inspect the circuit

1. Wait for **Saved**. Select the feature and press **Compile feature**.
   Follow **Run evidence** to the selected `compile-gherkin` revision. Check
   for `COMPILED` on the digest of the exact saved text, including the final
   newline. If compilation stops, correct the line it names. The last good
   circuit can still be visible while the new text is invalid.
2. Open **Circuit view**. Trace `order` and `desk` from the input to `answer`,
   then follow `answer.status` to the three outcomes. Inspect the generated
   expression. The first decision should test the order state. Selecting a
   scenario should reveal its clauses and named provider.
3. Use **Bind providers** for the ports the circuit needs. This example compiles
   the transformation into a local decision, so it needs no remote lookup of an
   order. For a call to another capability, review its namespace, ID, revision
   digest, request and result contracts and the mapping for each required field.
   Accept contract-derived completions only after checking their meaning.
   Resolve any unbound or ambiguous provider by identity before proceeding.
4. Reopen the saved project. Match the feature, SEJ and any bindings to the
   revision just reviewed. The [editor scenarios](../../live-circuit/circuit/agent/frontend/data/interface/view-project-file.v1.feature)
   describe compilation, saved bindings and recovery.

## 5. Prove each decision

The example names four tests. A name alone supplies no recorded input or answer.
Open each named case in its scenario and choose **Write fixture**. Use the
uppercase values from the matrix as the request fields and select the expected
outcome. Run the actual decision through the kernel. This case has no external
provider answer to mock. When a real provider supplies data, use an approved
recorded answer for that step and keep its provenance.

Where **Generate fixtures** is available, compare its cases against the matrix.
If generation waits for a provider contract, use the named cases above and
record the gap. Never count a requested fixture as a completed run.

For **Ready and open**, the request is `{"order":"READY","desk":"OPEN"}`.
Check both fields in the returned object.

```json
{"contractId":"decide-order-pickup-result.v1","status":"COLLECT_NOW"}
```

Run all four fixtures. Use **Check coverage** to find missing decisions and
unbounded inputs. The outcome check can cover three statuses while testing
only one way to reach `NOT_READY`. Keep both desk states for a preparing
order. If **Preparing and closed** reports `DESK_CLOSED`, open **Debug**,
step through `answer` and check which condition ran first. Correct the feature
rule, compile again and rerun the complete matrix.

**Scope of the example.** The local Build compiler and shared SEJ fixture runner
on `node-page` checked the feature above against all four rows. The coverage
check found three status values and no gaps. This exercise has no staging
project, estate publication or live acceptance receipt.

## 6. Save, assemble and try the consumer

Review what the project kept. The files have different responsibilities.

| Project file | Check on reopen |
| --- | --- |
| `project.json` and `build-project.json` | Project identity, chosen interface and build state. |
| `features/decide-order-pickup.feature` | Saved canonical text and scenario identities. |
| `circuits/decide-order-pickup.sej.json` | Generated decision, inputs and outcome conditions. |
| `bindings/` and `fixtures/` | Any resolved dependencies and the saved cases for this revision. |
| `evidence/` | Available run and attempt references. A stopped attempt can have no provider run. |

For an assembled deliverable, choose **Bind assembler**, review the source
revision and assembler declaration, then **Bind** and **Assemble**. Verify the
returned manifest, entry, file digests and successful build against this
revision. If the assembler is missing or stale, record the gap. A prior build
does not cover later edits.

For an API project, **Run** opens the request panel. Choose **Load input** or
enter the request. Review the provider list before **Send request**. A project
can call real bound providers, so use authorized, isolated data. Inspect the
return and any child runs. If a platform port requires a published capability,
use fixtures for that step and defer its live proof to the selected declaration.

## 7. Make the first estate release

The saved project, an assembled software manifest and an active estate
declaration are three different results. Decide which one the caller needs.
For a shared capability, carry the approved source through these checks.

For a circuit that is one decision, or for providers the project writes, press
[**Release**](../coding-agent/projects/README.md#release-a-project-to-the-estate) in the project's bar.
It does steps 2 and 4: it writes the declaration, sends each change in order, passes each
receipt's digest to the next change and reads back what the estate runs. Steps 1, 3 and 5 stay yours.

1. **Check ownership again.** Confirm the intended namespace and unused identity
   through authorized estate reads. If it exists, stop the creation path and
   [compare the existing declaration](estate-capability-lifecycle.md#2-open-the-owning-scenario-in-project-code).
2. **Prepare a complete declaration by rule.** Use the project's reviewed authoring
   provider or a qualified SEJ project for that declaration type. Match the
   capability ID, input and result schemas, root, terminal decisions, operations,
   bindings and fixtures to the saved source. Review the canonical feature
   association and candidate digest. If the writer cannot handle first creation,
   name that gap and build the missing tool in Project code. A repair tool that
   expects an existing base should reject this request.
3. **Plan first-release recovery.** A new identity has no previous working
   revision. Identify how to withhold use or withdraw the new selection under
   the writer's supported controls. Keep consumers on their existing behavior
   until acceptance. Avoid promising rollback to an invented revision.
4. **Publish and activate separately** under the applicable authority. Save each
   receipt. Verify the exact candidate was retained before selecting it. Then
   read back the selected document, feature text, contracts, operations and
   provider identities. For an estate document using the existing writer, see
   [the release procedure](estate-capability-lifecycle.md#5-publish-then-activate).
5. **Prove the new entry and its first consumer.** In Maintenance, inspect the
   selected revision and run the authorized success and adverse cases on fresh
   traces. Bind the consumer to that revision and run through its actual entry
   point. Verify the returned value and any effects. Record each result and
   [leave a handoff](estate-capability-lifecycle.md#handoff-checklist) with
   the project, revisions, evidence and outstanding checks. **Copy the receipts**
   in Release gives the table of changes, runs and digests.

The [MongoDB release record](mongodb-document-store-2026-12-30.md#publish-and-activate-the-two-documents)
shows how to compare publication bytes with a selected document when the
estate also returns a distinct document digest.

For an example of a supporting project used in a repair, see
[Prepare Vault Repair](store-credential-2026-12-30.md#restore-the-promise-in-project-code).
Its job ended with reviewed requests. The existing estate writer applied them.
That separation let the engineer inspect what would change before any shared write.
