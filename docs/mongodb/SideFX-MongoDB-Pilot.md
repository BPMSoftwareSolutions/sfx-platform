# Portable SEJ projects and contract management in MongoDB

**SideFX engineering proposal · 26 December 2026**  
Reviewed against [sfx-platform at ab049e13](https://github.com/BPMSoftwareSolutions/sfx-platform/tree/ab049e1383c069cb3fd2f24c953fceb8d1ccbe92). This proposal records design decisions for review. No MongoDB connection, deployment, publication or activation was performed.

## The first demonstration

An engineer selects a saved revision in Project code, closes the workspace and opens it on another machine while the original Azure SQL estate is unavailable. The engineer can inspect the exact feature, circuit, fixtures and bindings, see unresolved dependencies, and find every scenario using a selected contract. Opening the project starts no capability execution. The engineer then qualifies the revision against a different estate through a separate action.

Start with **MongoDB as a document provider for Identity**. Keep the existing save path available during the pilot. Store a verified revision after the editor has confirmed its save. Prove recovery and contract queries before considering a change to the production store.

## What the current product establishes

| Observation | Engineering consequence |
| --- | --- |
| [Estate conversion](https://github.com/BPMSoftwareSolutions/sfx-platform/blob/ab049e1383c069cb3fd2f24c953fceb8d1ccbe92/live-circuit/circuit/agent/js/estate-project.js#L222-L274) gathers selected capabilities in batches of up to 25, retains named dependencies and records gaps. | Preserve the original [estate-project.v2 membership](https://github.com/BPMSoftwareSolutions/sfx-platform/blob/ab049e1383c069cb3fd2f24c953fceb8d1ccbe92/live-circuit/circuit/agent/frontend/contracts/estate-project.schema.json) unchanged. Its closed schema calls for a separate manifest around it. |
| [The editor saves project edits](https://github.com/BPMSoftwareSolutions/sfx-platform/blob/ab049e1383c069cb3fd2f24c953fceb8d1ccbe92/live-circuit/circuit/agent/js/github-project.js#L132-L157) and [reads the files back](https://github.com/BPMSoftwareSolutions/sfx-platform/blob/ab049e1383c069cb3fd2f24c953fceb8d1ccbe92/live-circuit/circuit/agent/js/page.js#L1190-L1215). | Capture the acknowledged project identity, revision and readback. Changing a document provider alone would miss the editor's conversation edits. |
| [Opening reconstructs the project from its files](https://github.com/BPMSoftwareSolutions/sfx-platform/blob/ab049e1383c069cb3fd2f24c953fceb8d1ccbe92/live-circuit/circuit/agent/js/estate-project.js#L305-L395). Run on the kernel checks current estate digests and invokes a published capability by name. | Prove archive recovery, target qualification and activated execution separately. A restored graph supplies no authority to execute. |
| [The staging record](https://github.com/BPMSoftwareSolutions/sfx-platform/blob/ab049e1383c069cb3fd2f24c953fceb8d1ccbe92/tools/estate-changes/convert-estate-capabilities/README.md) reports 40 selections becoming 50 capabilities and 237 listed files. Reopen took 19 seconds, about three in the database. | Benchmark conversion, retrieval, transfer, verification, graph reconstruction and rendering separately. A faster database addresses only part of the measured delay. |
| The same record found 459 greeting templates among 779 capabilities. The converter itself had no saved fixtures. | Archive missing or template features honestly. Add regression fixtures for complete, partial and refused conversions before using the converter to qualify a migration. |

### Preserve the authority boundaries

The experience and canonical Gherkin govern expected behavior. SEJ specifies executable behavior. A project revision identifies the exact set of artifacts. An estate selects the active declaration and its providers. Identity keeps project documents, run records and evidence.

The [product contract](https://github.com/BPMSoftwareSolutions/sfx-platform/blob/ab049e1383c069cb3fd2f24c953fceb8d1ccbe92/docs/sla/product-contract.md#L616) assigns project documents to Identity through `project-store` and excludes cloud object storage. A managed MongoDB database can implement that Identity responsibility. A separate object-store archive would require an explicit change to the contract. Keep the API catalogue bucket dedicated to catalogue objects.

Build capture, restore and comparison as deterministic SEJ projects, starting with the canonical features in Project code. Bind the admitted storage provider through the API and the estate's declared profile mechanism. Establish that the required MongoDB dependency, connection and operations can be realized in that profile. A missing mechanic is a separately identified gap. Keep database clients and credentials out of Project code.

Check the exact deployed namespace, operation, revision and response shape. The [catalogue form](https://github.com/BPMSoftwareSolutions/sfx-platform/blob/ab049e1383c069cb3fd2f24c953fceb8d1ccbe92/docs/coding-agent/project-store/form.mjs#L15-L50) describes a SQL-backed document request. A [dated engineering record](https://github.com/BPMSoftwareSolutions/sfx-platform/blob/ab049e1383c069cb3fd2f24c953fceb8d1ccbe92/docs/coding-agent/gherkin-authoring.md#L201) also identifies a separately addressable estate capability called `project-store-v2`. Verify contract compatibility before binding either.

## Storage design

All collection names below are proposals. Use the authenticated Identity scope on every operation. In the pilot, scope includes the signed-in principal and project. For enterprise use, partition by tenant and apply explicit workspace grants before exposing a private project's material in a shared registry.

| Collection | Unique identity within scope | Stored material |
| --- | --- | --- |
| `project_documents` | Kind and SHA-256 of exact bytes | Immutable UTF-8 content as binary, byte length, media type and contract identifier. Preserve the original export and the saved file separately when their bytes differ. |
| `project_manifests` | Content digest | Ordered path-to-document mapping, membership file, dependency identities, configuration, schema and binding references, fixture references and recorded gaps. Use bounded pages for large manifests. |
| `project_revisions` | Revision digest | Content digest, predecessor, source revision, conversion evidence references and authoring provenance. Keep target qualification records separate so later evidence cannot change this revision. |
| `project_heads` | Project and branch | One current project revision and generation. Advance only from the expected predecessor. Keep each environment's active estate selection under estate control. |
| `contract_edges` | Revision, source identity, relationship, target identity and originating location | Rebuildable edges for scenario input, outcome, provider use, capability calls and fixture coverage. Store the source document digest and JSON Pointer with each fact. |

**Digest rules.** Reuse SideFX's existing digest and canonicalization rules. Preserve the original feature, graph and fixtures as verified bytes. Preserve saved text exactly, including whitespace and line endings. Record each path once, reject duplicate paths, and bind the ordered file list to a content digest. Keep location, database IDs, timestamps and provider receipts outside that content digest. A revert can reproduce the same content while acquiring a new revision identity. Record target-specific bindings and their digest separately from unchanged portable source. A change to a binding embedded in SEJ creates a new graph revision.

**MongoDB constraints.** Use [unique compound indexes](https://www.mongodb.com/docs/manual/core/index-unique/) for scoped content keys. MongoDB [limits BSON documents](https://www.mongodb.com/docs/manual/reference/limits/) to 16 MiB and nesting to 100 levels. Use bounded chunks with an ordered manifest and a whole-file digest for oversized files. Keep any parsed views disposable. Validate the envelope in MongoDB and the full SideFX schema with its declared dialect. The checked-in membership schema uses draft 2020-12, while [MongoDB validation](https://www.mongodb.com/docs/manual/core/schema-validation/specify-json-schema/) implements a variant of draft 4.

### Save, recover and handle competing writers

1. Capture one confirmed project revision. Check the project, conversation, file inventory and revision again before accepting the snapshot. An unreadable file or a changed source prevents advancing the head. A known conversion gap may be archived explicitly.
2. Keep immutable files and chunks through the declared provider. Read back each digest from the bytes actually returned. Reject collisions in metadata and mismatches in content. Retry identical writes by reusing verified content.
3. Verify every manifest member, saved binding and required reference. Write the immutable manifest and revision. Retain a receipt that identifies the source and destination revisions.
4. Advance one head with an [atomic conditional update](https://www.mongodb.com/docs/manual/core/write-operations-atomicity/) matching scope, branch and expected predecessor. For the pilot, use acknowledged [majority writes](https://www.mongodb.com/docs/manual/reference/write-concern/) on a replica set. A losing writer retains its candidate and sees the conflict. On a timeout, reconcile against the stored head and revision history before retrying.
5. Restore from the selected revision using verified bytes. Rebuild derived circuit views and indexes. Report missing or unresolved content by path. An interrupted save leaves the previous head readable. Keep unreachable staged data until retention and reference checks allow removal.

## Evidence for the pilot

I inspected the [retained staging sample](https://github.com/BPMSoftwareSolutions/sfx-platform/blob/ab049e1383c069cb3fd2f24c953fceb8d1ccbe92/docs/maintenance/evidence/2026-12-26/estate-conversion/answer.json.gz). It contains [five rows from an eleven-capability answer](https://github.com/BPMSoftwareSolutions/sfx-platform/blob/ab049e1383c069cb3fd2f24c953fceb8d1ccbe92/live-circuit/circuit/agent/frontend/converted-project.test.mjs#L1-L5). The excerpt is partial and cannot establish complete dependency coverage.

The 12 source files total 88,369 UTF-8 bytes. All five Gherkin and five graph digests matched. The two fixture files have locally computed digests. Applying the checked-in [formatting and recovery rules](https://github.com/BPMSoftwareSolutions/sfx-platform/blob/ab049e1383c069cb3fd2f24c953fceb8d1ccbe92/live-circuit/circuit/agent/js/estate-project.js#L212-L219) in isolation yielded 89,607 bytes before membership and other project metadata. Eight file digests changed. All original texts could be recovered against their source digests.

### First capability to restore

Choose `sidefx:capabilities/adapt-job-market-intelligence-evidence`. The sampled graph has four scenarios and four transformation ports. It lists no named callees or conversion gaps. The following values are from the original export.

| Artifact | UTF-8 bytes | SHA-256 |
| --- | ---: | --- |
| Gherkin | 3,621 | `9b5f5c321d264be753a5d824203c81c01f16905f7852df860eadb4a4535741b1` |
| SEJ graph | 13,462 | `ec8e375391a2d816f7a3c21ceaea5d0bcc05766afa6f743748019dbd4cbeab1a` |
| Fixtures | 6,585 | `f0dfef28de3efa2e28a35026fb7d64d9d2d41c532f7bf4e453a3b1b2df554666` |

All five fixture inputs validated against the embedded draft 2020-12 schema. There are eleven outcome assertions, one expected adaptation and four expected holds. All five carry a controlled composition response. These checks establish input and source integrity. Execute the actual bound provider independently before claiming live equivalence.

### A capability that must be held

`analyze-financial-position` contains eight port configurations with SQL Server procedure calls and a recorded `CALL_OPEN` gap. Archive it intact. For a target intended to be independent of SQL Server, identify all eight bindings and the unresolved selection. Require compatible declared implementations, reviewed resolution of dynamic calls and fresh target results. Retaining remote SQL access preserves a dependency that must be visible in the migration report.

## The first ontology query

**Which scenarios take or return `job-market-intelligence-adapter-record.v1`, and what evidence would a change affect?**

In the sampled graph, the root, `bind-jmi-adapter-receipt`, `verify-jmi-record-binding` and `verify-jmi-type-admission` each use the contract on input and output. Expect four distinct scenarios and eight directional relationships. The five fixtures name the root. Do not credit the three internal scenarios with execution just because their contracts match.

Index both directions by authorized scope, revision, relationship and identity. Resolve contract names with their schema digest and namespace. Flag equal names with conflicting definitions. Show paths from the selected contract through callers and consumers to relevant fixtures and run evidence. Bound recursive searches, deduplicate visits and report unresolved or truncated edges. MongoDB [graph traversal](https://www.mongodb.com/docs/manual/reference/operator/aggregation/graphlookup/) can supply candidates. Verify them against the selected manifests before admitting changes.

For enterprise use, distinguish project drafts from qualified releases and the active estate. Show the estate selection and index revision together. Route reviewed declaration changes through [Maintenance's governed change-set workflow](https://github.com/BPMSoftwareSolutions/sfx-platform/blob/ab049e1383c069cb3fd2f24c953fceb8d1ccbe92/docs/implementation-skills/maintenance/README.md#L128-L134). Read back the selected declaration before refreshing the index.

## Acceptance for the open-source pilot

These are proposed experience clauses. Author the full owning features, typed inputs, result variants, provider rows and decision rules in Project code before compilation.

```gherkin
Scenario: Restore my saved capability without the original estate
  Given I saved a verified project revision and the source estate is unavailable
  When I open that revision in a fresh workspace
  Then I can inspect every file exactly as I saved it
  And the revision check reports the verified manifest digest

Scenario: Detect another engineer's save
  Given another engineer advanced the project since I opened it
  When I try to advance the same branch from my earlier revision
  Then the other engineer's revision remains selected
  And I see which revision I must reconcile

Scenario: Review a contract before changing it
  Given I selected a contract in a verified project revision
  When I inspect its consumers
  Then I see each scenario that takes or returns that contract
  And each relationship links to the declaration that establishes it
```

| Gate | Required evidence |
| --- | --- |
| Archive | Verify original and saved digests. Retry unchanged content, interrupt a save, race two writers and request another principal's document. Confirm no accidental disclosure or head advancement. |
| Restore | Disable access to the original estate and original project files. Open from the MongoDB provider in a fresh authorized workspace. Compare original and saved bytes. Tamper with a test copy and verify the affected file is identified. |
| Discover | Rebuild the index. Recover four scenarios and eight directional edges for the sample contract. Require explicit uncertainty for an incomplete index or unresolved call. |
| Qualify | Import the approved source as an inactive target candidate. Resolve providers and contracts, run existing and independent cases, compare outputs and effects, and keep the SQL-dependent control held. |
| Activate | Publish and activate separately with authority. Read back the target revision and run the original caller. Retain both run identities and the prior approved selection for rollback. |
| Demonstrate portability | Repeat restore against PostgreSQL using the same project format. Compare content digests, contract relationships and observed behavior. Preserve exact bytes separately from any [JSONB projection](https://www.postgresql.org/docs/current/datatype-json.html). |

**Decision to expand.** Retain MongoDB if the same projects show useful improvements in recovery, contract impact analysis or operating cost. Measure p50 and p95 cold and warm open time, bytes transferred, document reuse, index freshness, conflict handling and recovery after interrupted saves. Report those results separately from time spent converting or executing capabilities.
