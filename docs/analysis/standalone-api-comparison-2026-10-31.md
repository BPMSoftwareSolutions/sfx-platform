# Direct HTTP comparison of legacy staging and the standalone API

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
