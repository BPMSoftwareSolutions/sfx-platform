This is the natural next evolution of SideFX. **We've reached the point where an entire software capability can be represented, versioned, inspected and maintained as a collection of semantic documents.**

MongoDB is a particularly interesting fit because of what we've accomplished in Project code.

As a team, we have reviewed the December 26 commits through [ab049e13](https://github.com/BPMSoftwareSolutions/sfx-platform/commit/ab049e1383c069cb3fd2f24c953fceb8d1ccbe92), inspected the actual converted SEJ documents and verified their digests.

[SideFX-MongoDB-Pilot.md](./SideFX-MongoDB-Pilot.md)

## 1. What we've actually achieved

The recent advancements are substantial.

| Advancement | Architectural significance |
|---|---|
| Multiple estate capabilities converted into one project | Capability extraction |
| Canonical Gherkin retained alongside SEJ | Behavioral authority |
| Named dependencies included automatically | Dependency reconstruction |
| Fixtures retained with their capabilities | Portable regression evidence |
| Projects reopened without reading the estate | Independent project persistence |
| Provider replacement with explicit review | Infrastructure variability |
| Revision-matched execution evidence | Reproducible engineering |

The [recorded staging results](https://github.com/BPMSoftwareSolutions/sfx-platform/blob/ab049e1383c069cb3fd2f24c953fceb8d1ccbe92/tools/estate-changes/convert-estate-capabilities/README.md) include 40 selected capabilities becoming a project containing 50 capabilities and 237 listed files.

We've effectively established the foundation for **database-independent software engineering.**

## 2. MongoDB as a SideFX storage provider

Here's how we will position it within the existing architecture.

```mermaid
flowchart TD
    A[SideFX Project code] --> B[Capability API]
    B --> C[Declared storage capabilities]

    C --> D[SQL Server provider]
    C --> E[MongoDB provider]
    C --> F[PostgreSQL provider]

    E --> G[Project documents]
    E --> H[Contract revisions]
    E --> I[Ontology relationships]

    G --> J[Verified project manifest]
    H --> J
    I --> J

    J --> K[Qualification]
    K --> L[Estate publication]
    L --> M[Activation]
```

The invariant remains capability invocation. Storage technology becomes variability.

An engineer working in Project code should experience the same lifecycle regardless of which admitted database provider fulfills the request.

## 3. How I would organize MongoDB

I would start with five collections.

| Collection | Responsibility |
|---|---|
| `project_documents` | Immutable Gherkin, SEJ, schemas, fixtures and bindings |
| `project_manifests` | Complete composition of each project |
| `project_revisions` | Revision history and provenance |
| `project_heads` | Currently selected project revisions |
| `contract_edges` | Searchable upstream and downstream relationships |

The existing immutable revision and compare-and-swap architecture fits this remarkably well.

MongoDB supports atomic conditional updates to individual documents, allowing concurrent engineers to advance a revision while detecting conflicting changes. [MongoDB Docs](https://www.mongodb.com/docs/manual/core/write-operations-atomicity/?utm_source=chatgpt.com)

Preserve individual documents by digest and assemble projects through manifests. MongoDB's 16 MiB document limit and 100-level nesting limit reinforce that design. [MongoDB Docs](https://www.mongodb.com/docs/manual/reference/limits/?utm_source=chatgpt.com)

## 4. The really exciting opportunity is ontology management

Imagine an enterprise engineer asking SideFX:

- Which capabilities consume this contract?
- Which applications depend on this provider?
- What breaks if I change this property?
- Which fixtures establish compatibility?
- Which customers are running superseded revisions?
- Which capabilities are portable to another infrastructure provider?

MongoDB supports recursive relationship traversal through `$graphLookup`, which could support these dependency queries. [mongodb.com](https://www.mongodb.com/docs/manual/reference/operator/aggregation/graphlookup/?utm_source=chatgpt.com)

Here's a real example in the converted estate evidence.

The capability `adapt-job-market-intelligence-evidence` contains:

| Artifact | Count |
|---|---:|
| Scenarios | 4 |
| Transformation ports | 4 |
| Fixtures | 5 |
| Outcome assertions | 11 |
| Shared contract | 1 |
| Input and outcome relationships | 8 |

That single contract participates in all four scenarios.

An engineer selecting that contract could immediately see its consumers, applicable fixtures, historical revisions and verification evidence.

**That is the beginning of enterprise contract impact analysis directly over executable semantics.**

## 5. Two important architectural considerations

### Preserve exact executable content

We checked the [five-capability staging sample](https://github.com/BPMSoftwareSolutions/sfx-platform/blob/ab049e1383c069cb3fd2f24c953fceb8d1ccbe92/docs/maintenance/evidence/2026-12-26/estate-conversion/answer.json.gz).

All ten supplied Gherkin and graph digests matched. However, applying Project code's formatting rules changed the stored bytes of eight of the twelve files.

Retain both the exact original bytes and their searchable MongoDB representations. This preserves deterministic reconstruction while enabling document queries.

### Distinguish storage portability from execution portability

One exported capability, `analyze-financial-position`, still contains eight SQL Server procedure calls.

We can preserve that capability in MongoDB today as project content. Executing it independently of SQL Server requires compatible provider replacements and fresh verification.

The recent provider replacement work is particularly relevant here.

## 6. How I would introduce this into SideFX

| Phase | Deliverable |
|---|---|
| **1. Persistence** | Save and restore verified SEJ project revisions through MongoDB. |
| **2. Versioning** | Immutable history, comparison, concurrent editing and rollback. |
| **3. Ontology** | Automatically derive searchable relationships from verified declarations. |
| **4. Portability** | Republish qualified projects against alternative database providers. |
| **5. Enterprise** | Tenant isolation, contract governance, impact analysis and cross-environment promotion. |

Implement the first phase through the existing Identity responsibility and declared `project-store` boundary, preserving the five-component architecture. The current contract reserves cloud object storage for catalogue objects, so a separate project archive there would require an explicit architectural revision.

The accompanying design document defines the pilot, acceptance scenarios and verification criteria. I haven't deployed MongoDB or changed either repository.

## 7. The strategic opportunity

This takes the capability sovereignty proposition considerably further.

An enterprise could eventually extract its capabilities from an existing estate, retain them as independently verifiable SEJ projects, change infrastructure providers, re-qualify them and deploy them into another environment.

The enterprise retains its:

- Business semantics
- Executable capabilities
- Contracts and ontologies
- Verification assets
- Dependency relationships
- Engineering history

**The enterprise owns its executable intelligence, independently of the infrastructure used to realize it.**

Make SideFX itself the first customer of this capability. Prove that SideFX can migrate its own project documents, reconstruct its own ontology and re-qualify its own capabilities across storage providers.

This will be an exceptionally compelling enterprise demonstration.