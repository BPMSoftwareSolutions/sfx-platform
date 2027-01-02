# Direct HTTP comparison of legacy staging and the standalone API

> **Dated record.** It describes what was observed or decided on its date, not current behavior.
> The [product contract](../sla/product-contract.md) and [platform SLA](../sla/product-sla.md) govern current behavior.
> The two hosts compared here say where each request ran then.
> [Calling a capability](../sla/product-contract.md#calling-a-capability-needs-no-endpoint) never means
> choosing between them. That is separate from the URL the desktop's sign-in asks for.

## Signed-in run and Estate cutover

The Windows desktop can use the standalone origin for an individual run.
In a packaged Explorer, Observe admitted `say-hello-world`, received its graph
and execution events, and displayed `hello-world-greeting.v1`. The user CLI
reopened the same run and submitted a separate run with the same greeting.
Desktop restart restored the session and the API rejected its token after logout.

| Check on the deployed standalone API | Observed |
| --- | --- |
| Direct signed-in submission and replay of the same header key | HTTP 202 twice, same run ID |
| Live and stored evidence for the greeting | All 27 original events matched after SHA-256 verification and Brotli decoding. The estate marked the trace complete |
| Independent repeat from the packaged desktop | Run `41948b33-ceb5-6e60-04f2-a8264b5aa993` ended `completed` on its stream. A fresh session found 27 stored events, `captureStatus: capturing`, and null run and output documents. The worker logged `completion answered null` for that ID |
| Conflicting body and header keys | HTTP 422. The outer code was `CELL_EXECUTION_FAILED` and included the `IDEMPOTENCY_KEY_CONFLICT` reason |
| Authorized topology | `read-estate-execution-topology` returned `READ`, estate `estate:34`, scope `sidefx:capabilities`, `read: true` |
| Estate live subscription | Signed-in `GET /events?since=0` and `GET /sfx/v1/events` both returned HTTP 404 `OPERATION_NOT_DECLARED`. The published interface has a stream for a known run ID only |
| Node delivery | A signed-in `version-satisfies-range` submission for `1.2.3` against `^1.0.0` requested `node`, was admitted, then failed with `PROVIDER_LANGUAGE_UNAVAILABLE` on C# |
| Python delivery | A greeting requesting `python` completed. Its `/delivery` read returned HTTP 501, so the executing kernel could not be verified |

The initial desktop probe obtained scope and retained activity by admitting
five reader runs. That established that the estate has the data. Those
admissions have been removed from the desktop. The workspace backend must
serve authorized scope, retained data and subscriptions to the panes.
Standalone Estate, flight inspection, project inspection and snapshot-bound
provider inspection report the missing reads locally. The packaged Windows test
opened and refreshed Estate Live, Retained interval, Flight plans, Recordings and
Projects after sign-in and catalogue loading. It recorded zero outbound requests
and zero renderer POSTs during those actions. [Backend request](https://github.com/BPMSoftwareSolutions/sfx-api/issues/2)

Before switching the default, the API must serve the requested data without
adding inspection runs to user history. An authorized Estate subscription must receive an independently admitted run without a
preselected run ID and stop on loss of authorization. The standalone host must
deliver the Node semver cases to Node and expose the release kernel identity
for each target. A completed execution must have a recoverable stored result
when its first completion write fails. The deployed worker logs an unsuccessful
completion and calls `run.end(state)` anyway. The signed-in client preserves
the run identity and distinguishes that live end from confirmed storage.

[Signed-in HTTP and client evidence](standalone-api-cutover-2026-10-31.json)
and [deployed API source](https://github.com/BPMSoftwareSolutions/sfx-api/tree/9f99817e9277a1692be38b16065f38b0ebf84f89).

## Post-fix acceptance

On October 31 at 20:39 UTC, a direct HTTPS rerun against `sfx-api-test`
passed the four signed-in requests for `authenticate-ide-user`. Both
`sidefx%3Acapabilities` and `sidefx:capabilities` returned HTTP 200.
Details reported `READ` with identical contents across all 45 result sets.
Scenario reported `AVAILABLE` with identical contents across all five slides.
The 80 navigation rows and the slide IDs and SVGs also matched the saved
legacy hashes. Logout returned HTTP 200 and the revoked session returned 401.
[Signed-in acceptance receipt](standalone-api-ingress-acceptance-2026-10-31.json)
and [ingress fix](https://github.com/BPMSoftwareSolutions/sfx-api/commit/ef32bda794b8d25d8793e996182171c1e89a2369).

## Before the ingress fix

The fixture was `authenticate-ide-user` in `sidefx:capabilities`. Each host
received the same capability, namespace and scenario. Within each host's test,
the session stayed fixed while the query used an encoded colon, a literal
colon, or omitted the namespace. All requests went directly to HTTPS.

| Operation | Legacy staging | Standalone |
| --- | --- | --- |
| Catalog | `GET /api/circuit/v1/capabilities` | `GET /sfx/v1/circuits` |
| Details | `GET /api/circuit/v1/capability-details?capabilityId=authenticate-ide-user` | `GET /sfx/v1/circuits/authenticate-ide-user/details` |
| Scenario | `GET /api/circuit/v1/scenario?capabilityId=authenticate-ide-user` | `GET /sfx/v1/circuits/authenticate-ide-user/scenario` |

Both catalogs returned 740 capabilities. Legacy placed the list in
`capabilities`. The standalone API returned a JSON array.

Legacy details accepted both spellings of the namespace and returned 80
navigation rows. Standalone details returned HTTP 200 for both spellings, but
the body reported `NAMESPACE_MISMATCH` for `sidefx%3Acapabilities` and `READ`
with 80 navigation rows for `sidefx:capabilities`. Legacy scenario returned
five slides with either spelling. The standalone scenario returned HTTP 404
with `CELL_EXECUTION_FAILED` for the encoded colon and
HTTP 200 with five slides for the literal colon. Omitting the namespace also
returned a successful read on the standalone API.

The standalone ingress obtains the entire query with
`Uri.GetComponents(UriComponents.Query, UriFormat.SafeUnescaped)` and builds
JSON members from that string. A local .NET reproduction preserved `%3A` in
the value at that step. Split the escaped query into key/value pairs and
decode each key and value once before binding the operation input. The
regression check should call the deployed HTTP endpoint with both namespace
spellings and compare the returned navigation rows and circuit slides.
[Ingress declaration](https://github.com/BPMSoftwareSolutions/sfx-api/blob/ae0f01df5ac2b3ff57f1d74f67bff4ea82b84835/providers/sfx-api-ingress.dependency.json#L174-L253)

The catalogue identity pairs, the 80 navigation rows and the five slides'
SVG content all matched across hosts on the successful literal-colon reads.
The [redacted HTTP receipt](standalone-api-comparison-2026-10-31.json) records
the exact paths, response fields, counts and hashes.

For stored run `ba94da98-9684-491a-a2b0-3f370e0b8db6`, standalone returned
`run.state = completed`, output contract `hello-world-greeting.v1`, a
`graphs` envelope, and zero retained event chunks. The live event stream
and delivery read both returned HTTP 501 `OPERATION_DISPATCH_NOT_DECLARED`.
Legacy returned HTTP 404 for this run under the available session.

Legacy used an existing staging-bound user session with the circuit session
cookie. Standalone used a separate acceptance principal with a bearer token.
The principal difference limits comparisons of saved-run visibility. The
encoding comparisons within each host used the same principal for every case.
