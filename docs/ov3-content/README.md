# OV3 HTML content viewing and publication

**Product decision, November 5, 2026:** view OV3 HTML pages privately first, then
explicitly publish selected pages publicly. The API and isolated delivery host are
deployed, and the hosted browser flow is live and qualified on staging.

OV3 produces and retains a page. SideFX lets an authorized person open it, review
it, and publish a particular revision at a stable URL. Generating or retaining
HTML does not make it publicly accessible. Reading a page never runs its producer.

The [versioned JSON delivery contract](content-delivery-contract.v1.json) maps the
accepted UX deck to eight screens, named controls, service dependencies, ownership,
delivery phases and 26 acceptance criteria. Version 1.1.0 requires end-to-end
implementation, integration, owner service publication, deployment and operational
acceptance. D1, D2 and D3 are required stages of one delivery obligation. A private
client increment, an owner handoff or disabled required controls do not complete it.

The [inexpensive delivery contract](inexpensive-delivery-contract.v1.json) adds
composition-first custom HTML authoring through OV3: deterministic reuse before
bounded System One selection, estate-owned lifecycle changes, explicit component
boundary obligations, and measured cost per verified delivery. Its first proof is
a custom-styled page through the existing Content journey, followed by a second
page that reuses the retained design. It preserves the full delivery obligation
above and records requirements, not a new deployment or acceptance claim.

See the [staging delivery evidence](inexpensive-delivery-evidence.v1.json) for the
two verified editions and the before/after custom CSS inquiry. The replay corrected
the answer for the tested principal. Unassisted authoring still needs a reliable
estate binding for the declared writer. Retained evidence:
`0cb674ab-ea1d-498a-833f-aea20c06046c`, commit run `704cee5f-f156-ea2c-6e19-09929748fbfe`.

**Working staging increment, November 5, 2026.** Content supports private preview,
full-page viewing, original download, explicit publication, anonymous byte
verification, comparison, stable-URL updates, history and withdrawal. Actual
outputs from all three OV3 producers pass private browser and native checks;
converted articles and topology interactions also pass anonymous delivery.
Linked CSS, imported styles, SVG and fonts pass private/public delivery and
withdrawal checks. The [implementation status](implementation-status.json) records
the image identities, durable receipts, tests and remaining work.

Open [staging Content](https://sidefx-web-staging.azurewebsites.net/circuit/content)
after signing in. The user directed deployment of this useful increment while
remaining estate work continues. Final acceptance and the independently signed
desktop installer remain required; this staging release does not reduce the contract.

## The first user journey

1. Open **Content** in the signed-in workspace. The client mounts the list,
   preview and page details before requesting data.
2. Select an HTML artifact from the authorized library, or open an artifact
   reference supplied by an OV3 result. Show its title or filename, collection,
   generation source when available, and revision.
3. Read the complete page in an isolated preview. Preserve its typography,
   styling, images, links and supported interactions. Offer a full-page private
   view and a download of the verified original. Refresh performs only reads.
4. Choose **Publish**, select a site and path, and review the exact revision and
   audience. Publication becomes successful only after the owner writer returns
   a receipt and the public route reads back the selected bytes.
5. Share the public URL. Later generation creates a new private revision; the
   public URL continues serving its pinned revision until explicitly updated.
   Unpublish withdraws delivery without deleting the retained source.

During implementation or a service outage, unavailable operations report their
actual state in the mounted pane and offer appropriate recovery. They never
appear as an empty library or a successful preview. Delivering that error state
does not fulfill the working feature: complete its reader, writer and delivery
services and demonstrate the successful flow before final acceptance.

## Existing foundation

The [read evidence](read-evidence-2026-11-05.json) records authenticated GETs to
the operational API. The catalogue contains these producer and reader identities:

| Capability | Relevant declared behavior |
| --- | --- |
| `render-markdown-html-page` | Publishes UTF-8 HTML with source, renderer and presentation-profile evidence; output contract `markdown-page-publication.v1`. |
| `convert-markdown-to-html` | Creates `html-page` artifacts with `text/html`, filenames and collection membership in the owned artifact store. |
| `render-scenario-topology-page` | Returns an interactive HTML page with scene and renderer identities; output contract `scenario-topology-page.v1`. |
| `read-artifacts` | Lists an owner's artifact addresses, media types, sizes, digests, collections and provenance. |
| `download-artifact` | Declares artifact delivery on stdio to a client listener; its receipt is not an HTTP page body. |
| `read-retained-artifact` | Resolves retained content by digest. |
| `read-available-artifacts` | Lists the retained artifact shelf. |

Capability registration and contract inspection establish these declarations,
not a successful rendering or browser-delivery execution. The inspected OV3 run
`ec5572df-0c55-44ef-8317-890c2d70992e` answered the capability inquiry; its visible
result reports `NO_DISPATCH_EVIDENCE` and contains no generated page to qualify.

There are two storage references to reconcile: owned artifact IDs and retained
content digests. The API must resolve both within the caller's visibility scope.
A digest proves byte identity, not ownership or permission. The legacy
[retained reader source](../../../sfx-embody/sql/migrations/declare-retained-artifact-read.sql)
does not itself establish a principal-scoped HTTP authorization boundary.

The estate already has a
[site serving declaration](../../../sfx-embody/examples/json-authoring/serve-published-site.dsl):
`SITE` in `sidefx:sites`, an owner, collection, entry page, allowed capabilities,
and a local listener address. Reconcile the hosted publication model with this
declaration. Its local worker/listener flow does not establish anonymous hosted
delivery or a public publishing permission.

## Platform and API boundary

The current [workspace adapter](../../clients/api/workspace.mjs) maps
`/workspace/pages` to `/sfx/v1/pages`. That is a structured UI declaration consumed
by [page-runtime.js](../../live-circuit/circuit/page-runtime.js), not an HTML
artifact response. Keep these contracts distinct.

The initial inspection predated the new content interface. API staging now serves
the [declared content reads and publication operations](http-contract.md) under
`/sfx/v1/content` and the anonymous published-content resolver. The initial
`/sfx/v1/artifacts` refusal is historical evidence, not the current Content binding.

| Owner | Work |
| --- | --- |
| `sfx-embody` | Normalize producer artifact references and existing SITE/collection meaning; declare publication, revision, visibility and withdrawal behavior through established writers. |
| `sfx-api` | Publish authenticated metadata/content reads, resource authorization, publication operations and anonymous reads restricted to explicitly published revisions. |
| `sfx-platform` | Consume those contracts; implement library, preview, public delivery, domain routing, integrity checks and browser isolation. Share client adapters with desktop. |
| `sfx-dal` | Own any required identity schema changes. |

Platform does not add a database reader, use a machine session to bypass a user's
permissions, admit reader jobs, or invoke HTML production when a page opens.
No kernel or API deployment is part of this platform change.

## Page and publication identity

Preserve the artifact's existing identity. A page revision needs its source
reference, exact HTML digest, byte length, media type/encoding, filename,
title/language when provided, and any dependency manifest. Keep producer/run,
source Markdown, renderer and profile evidence when present; unknown provenance
stays unknown. Do not require all HTML to come from a particular producer.

A separate publication record binds a site and normalized path to one immutable
page revision and dependency manifest. It also records publication state,
revision for concurrency checks, publisher, timestamps, and the writer receipt.
The estate declarations retain publication state, immutable revisions, assets and
idempotent write receipts; the API supplies authenticated ownership and verifies bytes.

Collections group content. They do not implicitly publish every member. Assets
must be explicitly included in the selected revision. Reserve platform route
names, reject traversal and conflicting paths, and guard publish/update/unpublish
against the publication revision the person reviewed. Repeated submissions must
not create duplicate publications; an uncertain write is reconciled by readback.

## Rendering and delivery

Render the retained HTML as a complete document, outside Explorer's DOM. Serve
content with its own enforced policy and isolate it from workspace credentials,
native desktop bridges and the authenticated API. Use a dedicated content origin
for public delivery. Private content requires authorization on every delivery;
the delivery mechanism must not expose API bearer tokens to the document.

Two delivery profiles cover the stated producers:

| Profile | Behavior |
| --- | --- |
| Article | HTML and CSS, images, anchors and native disclosures; scripts disabled. |
| Interactive document | Isolated local JavaScript for topology controls; no workspace/native access, automatic capability execution, unrestricted networking, forms or popups. |

Use browser sandboxing and an enforced HTTP Content Security Policy. Do not pair
script permission with same-origin permission for content on a privileged origin.
Sandbox flags and request restrictions are separate controls; a sandbox alone
does not block all outbound requests. These constraints follow the
[HTML sandbox model](https://html.spec.whatwg.org/multipage/iframe-embed-object.html#attr-iframe-sandbox)
and [CSP sandbox directive](https://www.w3.org/TR/CSP3/#directive-sandbox).

Resolve relative images, stylesheets, scripts and page links against a retained
manifest and publication path, not Explorer's URL or an arbitrary remote fetch.
A standalone document can have an empty manifest. Missing assets or unsupported
network-dependent behavior are explicit preview findings. An embedded `sfx-search`
request does not gain capability execution authority merely by being in HTML.

Verify length and SHA-256 before display; preserve original bytes. If an explicit
transformation is needed, retain its result as a different revision with its own
digest. HTTP response policies do not require rewriting the document. Do not
insert headers, navigation or metadata into HTML and still claim the original
digest. Metadata edits that change the page produce a new artifact revision.

Public article URLs return complete HTML suitable for direct reading and
indexing, with the title and metadata authored in that revision. The signed-in
workspace supplies management controls. Private responses use `no-store` and
`noindex`; public caching must honor withdrawal, including asset delivery.
Withdrawal cannot erase copies already downloaded by readers.

## Delivery order and acceptance

All three stages must be completed. Intermediate checks organize implementation
and feedback; final acceptance requires the entire deployed workflow on browser
and desktop, including anonymous public reading, revision updates and withdrawal.

1. **Publish the private read contracts.** Resolve real outputs from all three
   producers, establish owner authorization for both artifact stores, and verify
   bytes through GET without any admitted run. Confirm the final routes and errors.
2. **Deliver the private Content workspace.** Add the shared client adapter,
   client-owned layout, verified document delivery and both rendering profiles.
   Test selection, deep links, refresh, keyboard access, narrow layouts, expired
   sessions, unavailable reads and isolation. Qualify browser and desktop
   separately; desktop publication retains its native release requirements.
3. **Deliver explicit public publication.** Reuse SITE/collection authority,
   add the owner writer and public resolution, then the Publish/Update/Unpublish
   controls and stable site paths. Qualify anonymous delivery and withdrawal.

Private acceptance requires actual retained pages from the operational producers:
an article with non-ASCII text and an image, converted pages with relative links,
and an interactive topology page. Demonstrate exact digests, authorized cross-page
assets, a second principal's denied read, and zero run admissions on navigation.

Public acceptance additionally demonstrates that a draft cannot be read anonymously,
only the selected revision and assets become public, a newer private revision does
not change the public URL, conflicting updates are refused, and unpublish removes
public delivery through every cache and asset path. Local fixtures support these
checks; they do not establish deployed acceptance.

**Next delivery work:** implement and publish the authenticated artifact reads
and producer-reference contracts through their API and estate owner workflows,
then complete isolated viewing and public publication. Deploy and qualify each
required service and client through its owning release workflow. The current
client, owner read implementations and built API image are intermediate artifacts; delivery
remains incomplete until the end-to-end acceptance criteria pass.

## Inspection baseline

On November 5, 2026, the running signed-in Edge Explorer at
`sidefx-web-staging.azurewebsites.net` displayed the inquiry run and its text
answer. The relevant surface was the capability workspace and run report; no
Content library or HTML preview was visible there. The footer reported
"Release not reported by this host," so the deployed build was not bound to a
source revision. No SideFX desktop window was present in the app inventory;
desktop content behavior was not inspected.

Local source inspection used platform revision
`517f3539a89b5fba4268b82d551e5a454cb02445` with existing unrelated changes. This
baseline predates the client increment recorded in `implementation-status.json`.
