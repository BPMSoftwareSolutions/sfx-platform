# HTTP reads and publication required for OV3 content

**Approved API direction, November 5, 2026.** The user approved these bindings
and authorized implementation. These remain required owner contracts for
`sfx-api` and the estate owner, supporting the agreed
[private viewing then public publishing journey](README.md). They have not been
fully deployed. API staging now serves authenticated list, article resolution,
revision and exact-byte reads. Live article originals match their declared
digests and lengths; anonymous access and missing references fail explicitly.
The estate's principal receipt reader also returns verified topology bytes from
the retained completion. API staging and the isolated content host now support
article and topology private viewing and the publication lifecycle. The shared
browser UI has passed live publish, compare, update, withdrawal and uncertain
result recovery checks. The hosted browser flow is deployed and qualified; the signed desktop release remains open.
Platform supports original-download transport for both reference families. The
[implementation status](implementation-status.json) records the payload shapes,
local checks and remaining delivery work. Implement,
publish, deploy and verify these contracts through the owning workflows, then
complete their client integrations. Document rendering and publication require
those contracts before enablement, and satisfying that dependency is part of
the approved delivery obligation. An unavailable route or an owner handoff does
not complete the feature.

## Authenticated library and revision reads

| Approved request | Required response |
| --- | --- |
| `GET /sfx/v1/content/artifacts?mediaType=text%2Fhtml&collectionId=...&cursor=...&limit=...` | Authorized HTML artifact descriptors; explicit empty result, bounded pagination and coverage. Reuse `read-artifacts` and reconcile the retained shelf. |
| `GET /sfx/v1/content/artifacts/{artifactId}?revision=...` | Descriptor for one authorized immutable revision, including content digest and dependencies. |
| `GET /sfx/v1/content/resolve?contentDigest=sha256:...` | Resolve an authorized retained digest to the same descriptor, or a named denial/missing result. Knowledge of the digest does not authorize a read. |
| `GET /sfx/v1/content/artifacts/{artifactId}/revisions/{revision}/body` | Exact authorized UTF-8 HTML bytes with media type, byte length and digest binding. An alternative JSON/base64 transport must reconstruct identical bytes. |
| `GET /sfx/v1/content/retained/{contentDigest}/revisions/{revision}/body` | Reauthorize a retained source through caller ownership evidence and return the exact selected revision; no synthetic artifact ID. |
| `GET /sfx/v1/content/artifacts/{artifactId}/revisions/{revision}/assets?path={path}` | Only a normalized path named by that revision's manifest, authorized under the same visibility scope, with its declared type and digest. |
| `GET /sfx/v1/content/retained/{contentDigest}/revisions/{revision}/assets?path={path}` | The same dependency check through the retained reference. A receipt without an owned collection supplies no implied assets. |

The session supplies the acting principal. An asserted owner or collection is
a selection, not an authorization grant. Bind authorization before resolving or
returning content. Apply the same checks to metadata, bytes, assets and aliases.
Missing/denied references may use a non-disclosing 404 according to owner policy.

A descriptor carries the existing artifact/store reference, immutable revision,
`contentDigest`, `byteLength`, `mediaType`, encoding, filename, and optional
title/language/collection/provenance. Return a versioned rendering profile and
manifest when required. The dependency manifest binds each relative path to an
exact digest, length and media type. Pagination and a refresh must disclose their
snapshot/coverage semantics; the frontend must not claim a complete library from
a truncated shelf.

The installed owned-source reader selects eligible resources from the same
principal-owned collection, using each original artifact name and its newest
version at or before the page's production timestamp. Tied versions are refused.
Newer resource versions cannot silently change that page. The bounded source
catalog permits 256 resources, 12 MiB total and 8 MiB per file. Offline HTML/CSS
inspection selects the transitive dependency set; unrelated files and navigation
links are excluded. Missing resources and ambiguous paths fail explicitly.
CSS, supported images, WOFF/WOFF2 fonts and supported audio/video are eligible;
HTML siblings and executable scripts cannot become assets through this catalog.

Static articles with relative assets use `article` profile version `2`: scripts
remain disabled while the separate, unprivileged content origin is retained in
the sandbox. This allows authenticated same-origin font loads using only the
scoped HttpOnly view cookie. The privileged application origin, its cookies and
native bridge remain inaccessible. Self-contained articles remain opaque under
version `1`; the pinned interactive topology profile remains opaque with only
its approved script hash. Neither profile combines script execution with a
privileged same-origin grant. See the [font fetching requirements](https://www.w3.org/TR/css3-fonts/#font-fetching-requirements)
and [sandbox origin rules](https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/iframe#sandbox).

Library rows use `content-summary.v1` for address metadata. Selecting a row reads
`content-revision.v1`, including the inspected dependency manifest; a summary is
never accepted in place of that detail response. `content-bytes.v1` carries
`contentDigest`, `byteLength`, `mediaType`, `encoding` and canonical `base64`.
Both the service and client verify the reconstructed bytes. Platform's local
download carrier remains `content-download.v1`.

Preserve producer receipt references for `markdown-page-publication.v1`,
`markdown-html-conversion.v1` and `scenario-topology-page.v1`. Resolve them through
one content descriptor rather than teaching the host to invoke each producer.
If a producer returns only transient HTML, the estate needs an explicit retain
action before that page can receive a durable private or public URL.

These requests perform declared reads. They must not submit `POST /runs`, return
reader job IDs, require job polling or call the rendering capability. Existing
`download-artifact` stdio delivery is insufficient as the HTTP body contract.

Require bounded response sizes and named errors for invalid selection, absent
or expired session, denied visibility, missing revision, digest mismatch,
unsupported media type, excessive size and unavailable service. Final codes and
limits belong to the published API contract. A changed revision is a conflict,
not permission to silently serve the newest bytes.

## Publication writer and reads

Reuse the estate's SITE and collection model. An explicit authorized writer
creates or updates a binding from `(siteId, normalizedPath)` to a page revision
and its exact dependencies. It checks the expected publication revision, path
uniqueness, publisher permission, source visibility and eligibility for the
requested audience atomically. Public delivery never follows a mutable "latest"
artifact reference.

The declared writer is bound through these caller-authenticated HTTP operations.
The API supplies the principal, reauthorizes the source and verifies the package;
the client supplies selection and intent only. SQL commits path uniqueness,
expected revision and the durable idempotency outcome in one transaction.

| Binding | Request / result |
| --- | --- |
| `GET /sfx/v1/content/sites` | Eligible existing SITE identities and caller-owned collection targets. |
| `GET /sfx/v1/content/publications?offset=0&limit=100` | Count-paired management discovery. |
| `GET /sfx/v1/content/publications/{publicationId}/history?offset=0&limit=100` | Immutable publication revisions, including withdrawn state. |
| `GET /sfx/v1/content/publication-requests/{idempotencyKey}` | Durable original success or rejection; unresolved is 404. |
| `POST /sfx/v1/content/publications` | `idempotencyKey`, `siteId`, `normalizedPath`, `audience: public`, `sourceReference`, `contentRevision`, `contentDigest`, `manifestDigest`. |
| `POST /sfx/v1/content/publications/{publicationId}/update` | The same source selectors, a fresh key and `expectedPublicationRevision`. |
| `POST /sfx/v1/content/publications/{publicationId}/withdraw` | Fresh key and `expectedPublicationRevision`. |

Writes return `content-write-outcome.v1`: publication ID/revision, canonical URL,
page and manifest digests, state, timestamp, idempotency key and durable receipt.
An identical retry returns the original outcome; changed intent with the same
key returns 409. A stale expected revision also returns 409. An uncertain client
result is reconciled by reading its key before permitting another write.

| Approved read | Required behavior |
| --- | --- |
| `GET /sfx/v1/content/publications/{publicationId}` | Authorized management state, pinned revision, URL and receipt. |
| `GET /sfx/v1/published-content/{targetId}?path={relativePath}` | Anonymous resolution of an explicitly public binding only. The query carries the complete path because hosted ingress decodes escaped slashes before route matching. Drafts, withdrawn publications and unlisted dependencies return no content. |

`targetId` is the caller-owned collection UUID for the eligible SITE. Public HTML
is served only from the isolated host at
`/sites/{targetId}/{normalizedPath}/{originalFilename}`. Keeping the original
filename preserves relative references. The API returns a verified JSON/base64
carrier, never active HTML on its privileged origin. Public descriptors omit
private source, collection, run and ownership references.

Publication-state reads use committed locking because withdrawal and publication
are revocable authorization. Declaration inventory remains read-mostly. The
isolated host reads anonymous publication state for every delivery and sends
`Cache-Control: no-store`. Platform confirms anonymous digest readback before
displaying publication success, and confirms 404 before withdrawal success.

Define public delivery authorization independently of a browser session. The
platform gateway must not use an operator session to expose private artifacts.
The public resolver must also serve public assets through the publication record;
an artifact digest URL must not bypass visibility or withdrawal. Specify cache
lifetime, invalidation and revocation for page aliases, revisions and assets.
For the initial release, revalidate publication state on delivery rather than
making revocable content indefinitely cacheable.

## Owner acceptance evidence

Supply actual retained outputs from all three producers and their resolved
descriptors, final endpoint/contracts, and response digests. Check:

1. The owner reads a page and every required asset; another principal and an
   anonymous caller cannot read that private revision, including by digest.
2. GET navigation, refresh and relative-link traversal produce no run admissions.
3. Malformed references, missing assets, stale revisions and byte mismatches
   return named failures without partial page success.
4. A publication admits only the selected page and explicit dependency set;
   unpublished siblings stay private. Publish and update read back identical
   digests through the eventual anonymous delivery path.
5. Concurrent updates, retries and interrupted writes have deterministic
   outcomes. New artifact revisions remain private until explicitly published.
6. Unpublish closes public page, alias and asset delivery, including caches.

The [inspection receipt](read-evidence-2026-11-05.json) records existing catalogue
and contract observations. It is baseline evidence, not acceptance of the above
required reads or writers. Final delivery requires successful operational reads,
writes and public readback in addition to this baseline evidence.
