> **Governing specifications:** [Product boundary and lifecycle contract](sla/product-contract.md) and [platform component SLA](sla/product-sla.md), effective 2026-11-07. This document is the proposal and the 2026-11-07 assessment that justified them; it does not state attainment.
>
> **Where this record differs, the governing documents win.** Three points changed after it was
> written. The change-independence window is cumulative from 2026-11-07, not an agreed reporting
> window ([SLA §3.1](sla/product-sla.md#31-plt-change-independence)). Every covered implementation
> change consumes the allowance, including ordinary, invariant and security repairs, not only
> boundary extensions and unsupported primitives ([change admission rule 4](sla/change-admission.md#rules-that-do-not-require-another-architectural-choice)).
> Accountable ownership of the content delivery host is assigned to sfx-api by the
> [content delivery boundary](sla/content-delivery-boundary.v1.json).

# Establishing the Product SLA

**The enforceable contract needs boundary rules, preservation predicates, and a state-transition protocol.** These should formalize the existing estate contracts, rather than introduce another orchestration layer.

The following is the proposed normative specification; it is not a claim that every enforcement point already exists.

**1. What may cross each boundary**

Every exchange must identify its contract version, request or correlation identity, relevant revisions, and provenance. Mutation requests additionally carry an effect identity and the authority basis. The receiving component validates these against its own trusted state.

| Boundary | What may cross | Authority and admissible effects | Receiving component’s obligation |
|---|---|---|---|
| **Estate → consumer, through the API** | Versioned presentation declarations, typed data, artifact references, available actions and observations | An authorized read permits presentation. Receiving a declaration does not authorize execution. | Validate compatibility, render inside client-owned panes, preserve identity/revision, and expose unavailable or unsupported content explicitly. |
| **Consumer → host API** | User intent, typed input, selected references, expected revision, retry identity and explicit review decisions | The authenticated session establishes the actor. Client-supplied identity or an enabled button does not establish permission. | Authenticate, authorize the requested interaction, preserve its payload and correlation, and return an actual receipt or explicit refusal. |
| **Host → estate execution** | Declared operation reference, input, authenticated actor context, applicable authority references and execution constraints | Authority permits only the operation and effects within its scope. | Resolve through the published contract. Do not select domain workflows or interpret business fields through host-specific branches. |
| **Estate declaration → kernel/providers** | Declared execution structure, resolved bindings, inputs and effect constraints | Existing execution and provider authority permits the specified effects. | Execute the declared mechanics, enforce applicable constraints, and report actual execution. Do not invent domain policy or fulfillment. |
| **Identity → authorization consumers** | Verified identities, relationships, role/grant decisions, scope and validity information | The identity authority establishes these facts; models and presentation declarations cannot grant themselves authority. | Enforce scope, expiry and revocation according to the identity contract. Credentials remain inside their designated credential boundary. |
| **Execution → retained estate evidence → consumer** | Outcomes, effect receipts, artifact identities, checkpoints, failures and lineage | Execution testimony establishes observed facts within its coverage. | Retain provenance and distinguish observed, inferred, missing and unverified facts. A successful process exit does not establish intent fulfillment. |

**Meaning can be represented across a boundary without transferring ownership of its interpretation.** A consumer can display “financial review required” and its declared actions. It must not implement the financial-review decision or choose the next workflow.

**2. Invariants expressed as predicates**

These are obligations, with explicit enforcement and evidence.

| Invariant | Required predicate | Enforcement | Evidence |
|---|---|---|---|
| **Authority containment** | Every admitted effect is within the effective actor authority, target scope and applicable revision/policy. | Host admission and the applicable estate/provider effect boundary. | Actor identity, authority decision, resolved operation and effect receipt. |
| **Consumer compatibility** | Every required interaction or presentation primitive is supported by the consumer’s declared contract versions. | Declaration publication/selection and consumer validation. | Required-versus-supported versions; successful rendering or a named incompatibility. |
| **Read purity** | Opening, refreshing or selecting a view admits zero capability executions and causes zero domain mutations. | Published read handlers and consumer interaction dispatch. | Request trace showing reads/subscriptions only. Operational access logging is allowed. |
| **Revision coherence** | Execution uses the authorized revision basis, or a selection explicitly permitted by its pinned resolution policy. | Estate resolution and execution admission. | Authorized basis, actual resolved revisions and invocation lineage. |
| **Durable acknowledgment** | An acknowledgment of retained input or work refers to durable state recoverable by its identity. | Owning persistence writer. | Independent readback of the original input references, revision and state. |
| **Retry integrity** | Reusing an effect identity cannot silently become a new effect. Ambiguous execution is reconciled before an unsafe repeat. | Estate workflow and effect-owning writer. | Existing receipt, writer idempotency result or explicit reconciliation evidence. |
| **Transition legality** | Every lifecycle transition satisfies its declared preconditions, authority and evidence requirements. | Estate transition operation. | Prior state/revision, transition identity, authority basis and resulting state/revision. |
| **Fulfillment integrity** | Required criteria are satisfied with accepted evidence, and required deliverables are accessible to their intended audience. | Estate fulfillment workflow. | Criterion-level results and delivery readback—not merely a model’s closing statement. |
| **Boundary independence** | A compatible estate variation requires no consumer, host or kernel implementation change. | Contract compatibility checks and acceptance execution. | Changed estate revisions exercised against unchanged application build identities. |

A digest establishes byte identity. **It does not establish authorization, correctness or fulfillment.**

**3. Feature lifecycle as an estate protocol**

First distinguish the **request lifecycle** from the **feature lifecycle**. Delivering a new capability does not automatically fulfill the request that required it.

For an existing eligible route:

```text
Request retained → Route resolved → Execute → Verify delivery → Fulfilled
```

When a route is missing:

```text
Request retained → Routing gap identified → Feature lifecycle
                 → Route available → Resume original request
                 → Verify delivery → Fulfilled
```

A temporary service failure or incomplete discovery is not automatically proof that a new feature is required.

| Legal transition | Preconditions and required authority | Required evidence |
|---|---|---|
| **Gap identified → Feature declared** | Existing capabilities cannot express the required route under the applicable contracts. Engineering authority covers authoring. | Original request reference, missing obligation, discovery basis, canonical feature identity and acceptance criteria. |
| **Feature declared → Reviewable** | Canonical feature/Gherkin representation, DSL twin, proposed workflow and flight plan are connected by explicit revisions. | Versioned design, composition, effects, dependencies, acceptance plan and professional HTML review surface. |
| **Reviewable → Authorized** | The applicable authority permits the proposed effects and revision basis. Existing valid delegation may satisfy this requirement. | Authorization receipt bound to the review manifest and effect scope. |
| **Authorized → Executing** | Authorization remains applicable; execution prerequisites for the next step are satisfied. | Execution admission naming the flight revision, actor, resolved dependencies and effect identities. |
| **Executing → Verifying** | The planned effects have produced receipts sufficient to begin their declared verification. | Actual effect receipts, implementation revisions and outstanding obligations. |
| **Verifying → Available** | Required capability/workflow criteria pass, and the route is selected and discoverable under its declared contract. | Verification testimony, independent readback and route-resolution evidence. |
| **Available → Original request resumed** | The retained request is compatible with the new route; its data and authority remain available. | Continuation linked to the original request and the selected workflow revision. |

These states describe obligations. They do not require a new service or an additional human approval at every transition.

**The HTML review document is the human representation of an immutable review manifest.** Approval binds that manifest’s identity and revision—including the feature, DSL, workflow, flight and authorized effects. A click submits the decision; the server-side authority records and validates it. Editing the document cannot silently preserve approval for different effects.

**4. Failure and revision rules**

Failures must return a structured disposition with the affected obligation, evidence, responsible owner and next admissible action:

- **Retryable:** retry under the estate’s declared policy.
- **Effect uncertain:** reconcile the existing effect identity.
- **Dependency missing:** create or resume a linked engineering obligation.
- **Authority required:** retain the work and identify the missing authority precisely.
- **Revision conflict:** reread, reconcile and produce a revised candidate.
- **Cancelled:** record the authorized cancellation; retain history.

A changed feature or plan creates a new revision. Authorization remains applicable only where its recorded scope explicitly covers that variation. Completed effects retain their original revision lineage; resumption must not rewrite their history.

**This makes the 99.9% goal operational:** the estate can change workflows, schemas, models, decisions, presentation compositions and lifecycle policies while preserving these boundary predicates. A consumer change is justified only by an unsupported interaction primitive or an intentional revision of the shared boundary contract—not by the arrival of another domain feature.

---

Therefore, **99.9% is the SLO for delivering product changes through the estate while keeping the consumer, host and kernel stable.** It can anchor the product SLA once its measurement and obligations are explicit.

| Element | Definition |
|---|---|
| **Measurement unit** | One independently accepted product change—not individual commits, database rows or flight steps. |
| **SLI** | Percentage of covered changes delivered entirely through estate/identity data without requiring consumer, host or kernel implementation changes. |
| **SLO** | At least **99.9%**, over an agreed reporting window. |
| **Evidence** | Accepted change identity, estate revisions, application build identities, delivery receipts and acceptance results. |
| **Exception allowance** | At most **0.1%** require an extension of the shared boundary or an unsupported primitive. |
| **Miss response** | Record the boundary deficiency, assign its owner and establish the corrective work needed to restore the objective. |

The denominator and scope must be fixed in advance. We cannot improve the percentage by splitting easy changes into smaller units or retrospectively excluding difficult changes.

The SLA then establishes the obligations between components: **the estate preserves published contracts; the consumer, host and kernel support compatible variation without feature-specific implementation changes.**

For the entire product, this architectural SLO sits alongside availability, delivery latency, durability and successful fulfillment. **99.9% here measures independence of change; it does not automatically establish those other guarantees.**

---

# Current state as of 2026-11-07 7:38AM

This section records the 2026-11-07 dirty-worktree assessment. Paths and line numbers refer to that reviewed working copy, including unpublished Content work; they are not a claim that those implementations are on main. The governing contract is above.

**Against the proposed SLA, this tree is mixed: some changes preserve consumer invariants, while others put estate variability into consumer code.** The classification needs to be by behavior, because several files contain both.

The clearest misalignments are:

| Finding | Evidence | Required disposition |
|---|---|---|
| **The CLI recognizes specific capabilities and implements their acceptance logic.** | `clients/api/sfx-api.mjs:156` dispatches named capabilities through special handling. `clients/api/hosted-acceptance.mjs:29` interprets `T4`/`T7`, recomputes concurrency criteria and constructs a fulfillment result. | Move capability-specific acceptance and fulfillment assessment into the estate. Retain generic transport, schema validation, identity correlation and byte verification in the client. |
| **Publication lifecycle decisions are implemented in the browser.** | `live-circuit/circuit/content-publication.js:25` derives eligibility; later code determines republishing behavior, reconciliation and retry availability from publication states and error codes. | The estate should provide available actions, eligibility reasons, review requirements and recovery dispositions. The consumer renders and submits those declarations. |
| **Rendering-profile evolution requires code changes.** | `live-circuit/circuit/content-client.mjs:42` recognizes `article` version `2`. `deploy/content/gateway.mjs:50` recognizes particular article and interactive-document versions. | Publish a trusted, versioned policy projection expressed through supported security primitives. Adding another profile using those primitives should be an estate change. Keep enforcement in the receiving component. |
| **Deployment selection is embedded in consumer implementation.** | `clients/api/content-view.mjs:3` fixes the content origin; `desktop/src/session.mjs:128` permits Content only for a particular API endpoint. | Resolve approved endpoints through trusted deployment configuration or an authenticated service declaration. Preserve origin restrictions; remove the need to edit code for an environment change. |
| **The consumer adapter implements a delivery-verification operation.** | `clients/api/content.mjs:111` interprets publication state, performs anonymous delivery checks and constructs `content-public-delivery-check.v1`. | Put publication-specific verification in an estate workflow, using a delivery provider. The consumer can independently verify downloaded bytes and display the retained delivery receipt. |
| **A hosted delivery service sits inside the consumer repository.** | `deploy/content/gateway.mjs:65` implements private-view tickets, sessions, document delivery and public asset delivery. | Establish its separate provider/host boundary and owner. It is more than frontend rendering, although it does not execute the estate kernel. Moving the directory alone would not resolve its embedded profile policy. |

**These parts are aligned with consumer ownership and should be preserved:**

| Consumer responsibility | Changes serving it |
|---|---|
| Session isolation and lifecycle | Expiry handling, session replacement detection, clearing private views and closing document windows when identity becomes invalid. |
| Faithful execution observation | Handling stream gaps, preserving execution identities, reconnecting, and distinguishing a run ending from a confirmed capability outcome. |
| Safe document presentation | Sandboxed windows, disabled Node integration, native-bridge isolation and constrained navigation. |
| Native interaction | Save dialogs, safe filenames, session rechecks before saving and verified original downloads. |
| Client-owned workspace | Mounting panes, preserving selection, local filtering and accessible controls. |
| Contract consumption | Checking schemas, revisions, digests, receipt identities and reporting explicit failures. |

These are reusable mechanisms. **A content library or a “Publish” button is not inherently a violation.** The violation appears when changing the estate’s publication rules, recovery policy or rendering profile requires changing those mechanisms.

The remaining files follow their owning behavior:

- **Build and installer changes** are consumer delivery mechanics, but packaging a capability-specific dispatcher does not make that dispatcher aligned.
- **Tests** for isolation, read purity and faithful rendering belong with the consumer. Tests that encode estate-specific lifecycle rules should follow those rules to their owner.
- **Documentation, investigation records and media utilities** are not production coupling. Historical findings should remain distinguishable from current contracts.
- **Changes already on `main` or pushed branches** receive the same architectural assessment; publication status does not establish alignment.

My disposition is to **retain the generic consumer mechanisms, extract estate-specific decisions, and explicitly assign the delivery-service boundary before consolidating this work**. Preserve the working experience while replacing its policy bindings.

This is an architectural assessment, not a measured 99.9% compliance score. A justified new consumer primitive still consumes the exception allowance when its accepted change falls within the agreed measurement scope. File counts cannot establish that percentage.
