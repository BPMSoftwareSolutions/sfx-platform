# Website home, circuit access and operator enrollment

> **Dated record.** It describes what was observed or decided on its date, not current behavior.
> The [product contract](sla/product-contract.md) and [platform SLA](sla/product-sla.md) govern current behavior.

Implemented in the existing dependency-free circuit host, October 13, 2026.
The approved home/enrollment deck is the visual reference. The original SFX
logo and retained Projects and parent/child circuit images are packaged static
assets. Public pages do not read estate declarations, regions, runs or events.
The desktop download catalogue remains the authority for package availability.

## Review locally

```powershell
node tools/live-circuit/preview-website.mjs --fixtures --port=8790
```

Open `http://localhost:8790/`. Every page is labelled **Local review fixture**.
The banner's **Review operator flow** link opens an admitted synthetic operator
session through the real host adapter. Accounts are held only in the fixture's
memory; stopping the process removes them. This does not enroll anyone in
SideFX, load a live estate, or establish live runtime acceptance. The fixture
identity service is test tooling, never a production authentication fallback.
Without `--fixtures`, the preview serves public pages with identity unconfigured.

The review shows responsive home, sign-in, get-access and enrollment pages.
The sign-in URL remains selectable when clipboard access is unavailable.
Synthetic users created during review can subsequently sign in separately;
enrolling does not replace the operator's session. Reusing a username preserves
the fixture's existing password, matching the declared upstream contract.

## Route and access boundary

| Surface | Route | Access |
| --- | --- | --- |
| Public website | `/`, `/index.html`, `/circuit/home` | Packaged editorial HTML and selected static images |
| Get access | `/get-started` | Public administrator-assisted setup guidance |
| Downloads | `/download`, `/download/install`, `/releases/desktop`, `/api/desktop/releases` | Existing public catalogue and delivery |
| Sign-in | `/circuit/login`, `/api/circuit/v1/session` | Existing identity session transport |
| Circuit views | `/circuit`, `/circuit/explorer`, generic declared pages | Verified user session; missing/ended sessions redirect to sign-in |
| Circuit data | `/api/circuit/**`, decks, scene/graph/evidence reads, `/events` | Verified session before handlers; per-run ownership remains enforced |
| Operator admission | `/operator`, `/api/operator/v1/admission` | Verified user session; no enrollment authority from login alone |
| Operator form | `/operator/enrollment` | Verified session plus explicit machine-approved host admission |
| Enrollment adapter | `POST /api/operator/v1/enrollment` | Same admitted session, same-origin JSON, bounded input and rate/concurrency limits |

The session transport is the explicit exception to the circuit API gate; its
run-list route retains its own session check. Client assets contain no private
data. New circuit API routes inherit the server gate. The existing CLI run
transport still validates a user bearer and preserves principal ownership;
the deployment gateway retains the existing machine API boundary.

The global observation stream validates each new batch before delivery. Both
global and run streams close at session expiry and immediately on local logout
or session replacement. Long-lived streams also revalidate every five seconds
for revocation elsewhere. Protected pages check session status at entry, focus,
expiry and every fifteen seconds to remove a stale view. These client checks
supplement the server boundary. Safe return navigation accepts local circuit
views and the two operator routes, strips credential-like query parameters,
and never repeats a Run or other mutation.

## Operator admission

The identity service has no browser operator role. Its existing enrollment
authority is the endpoint's machine credential. The platform bridges that
authority explicitly; it does not add roles to identity or infer authority from
the username, principal, Azure headers or ordinary session.

1. Sign in with an existing enrolled account and open `/operator/enrollment`.
2. The host sends an unadmitted session to `/operator`. Create an authorization
   request there. Its random request ID is bound to the current session and
   principal and expires after five minutes.
3. On your trusted operator machine, run the displayed command using the
   endpoint's existing configured machine credential:

   ```text
   sfx-api authorize-enrollment --endpoint https://YOUR-WORKSPACE --request REQUEST_ID
   ```

   Only approve a request you opened yourself. The updated CLI explicitly uses
   the same machine credential selection as `sfx-api enroll`; it never falls
   back from an ordinary user token. From this checkout, the equivalent command
   starts with `node tools/sfx-api/sfx-api.mjs authorize-enrollment`.

   > **Kept as written in October 2026; do not run it.** Today's client refuses this command with
   > `ENROLLMENT_NOT_DECLARED`. Its `--endpoint` belonged to that release.
   > [Running a capability needs no endpoint](sla/product-contract.md#calling-a-capability-needs-no-endpoint).

4. Choose **Check authorization**. The host admits that specific browser session
   for ten minutes, bounded by session expiry. Request IDs are consumed once.
   The admission is kept in bounded server memory and disappears on restart,
   logout, replacement sign-in or **End operator access**.

The browser never receives or accepts a pasted machine credential. The CLI
authorization endpoint refuses browser-originated requests and browser cookies.
The service credential stays on the host and is forwarded only to the fixed
`SFX_IDENTITY_ENDPOINT` enrollment ingress. The deployed gateway already supplies
that endpoint and `SDA_API_TOKEN`; no new secret, identity schema, provider or
SDA behavior is introduced. First-account bootstrap continues through the
existing operator CLI, since the browser flow requires an enrolled operator.
Update the operator CLI with this release before using the new command.

## Enrollment contract and states

The adapter sends exactly `{identifier,password}` to `POST /auth/v1/enroll` with
the existing operator bearer. Username maps to `identifier`; confirmation stays
in the browser. Identifier is at most 254 characters, nonblank and without
control characters. Password is 12–1024 characters and contains no NUL. The
minimum of 12 is verified against the existing `declare-enroll-ide-user` migration
pair; the platform does not change that declaration.

| Response | UI meaning |
| --- | --- |
| 201 + `ide-enrollment-result.v1` / `ENROLLED` | User enrolled; share the safe workspace sign-in URL |
| 409 + same contract / `ALREADY_ENROLLED` | Existing identity and password unchanged; no reset |
| 422 + same contract / `ENROLLMENT_REJECTED` | Review requirements; keep username and clear secrets |
| 503 + same contract / `IDENTITY_UNAVAILABLE` | Declared service unavailability; explicit retry only |
| 400 | Correct input |
| 401 / host admission 403 | Operator authorization required; not a bad new-user password |
| 429 | Too many requests; no invented countdown |
| Lost, malformed or mismatched response | Result unconfirmed; account may exist; reconcile before another submission |

The host forwards only allowlisted outcomes whose HTTP status and exact response
shape agree. It never returns an upstream token, identifier, principal or run ID.
It bounds body size and read time, response size, request duration, pending
admissions, grants, per-session rate and concurrent enrollment. It never retries
the write. Pending UI is indeterminate; it claims no provider stages or execution
evidence. Secret inputs clear on submission, validation failure, navigation and
history restoration. Neither adapter nor observer logs enrollment input.

The user supplied capability identifiers are retained as design context:
`capability_pk=101040`, `namespace_pk=3`, `capability_id=enroll-ide-user`,
`semantic_object_pk=206440`, `feature_pk=879`, `object_kind=CAPABILITY`.
The capability name/contracts were checked in repository sources; no live
database identity query is claimed. Semantic Flight Recording stays labelled
as a research direction on the public site.

## Verification and release

`verify-web-access.mjs` exercises the real observer against a synthetic identity
host, including denied anonymous deep links, direct data and streams, two-user
admission isolation, CSRF, input bounds, exact upstream forwarding, every
declared result, lost responses, duplicate password preservation, logout,
expiry, remote revocation and log canaries. It is a required offline gate.

`tools/live-circuit/verify-website-browser.mjs` is a required candidate browser
gate. It checks responsive/keyboard behavior, absence of anonymous data reads,
safe login return, HttpOnly custody, operator admission, pending/results, secret
clearing, clipboard fallback and sign-out. Existing downloads, nested circuit,
Linear/Combined defaults, provider-selection and prompt/delayed replay gates
remain in place. No sleeps replace required acceptance signals.

Staging smoke now signs in its existing acceptance principal for protected
reads and separately demonstrates anonymous refusal. External live observation
uses its own authenticated session; retained-run acceptance expects a server
redirect to login. Public presentation captures remain anonymous; declared
pages, provider views, specimens and DOM safety run in the authenticated context.
The staging lock, required gates, rollback and kernel acceptance boundary are
unchanged. The new local checks do not establish deployment, a real enrollment,
or fresh live nested execution. Those require the normal staging acceptance run.
