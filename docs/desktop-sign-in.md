# Desktop sign-in

Implemented 2026-10-13 from the approved six-slide design in
`artifacts/desktop-sign-in-design-2026-10-13/`. The shared HTML/CSS uses the original
SFX logo, navy/cyan palette, persistent labels and native OS window controls.
Windows, Linux and both Mac architectures use the same screens and session policy.

## Try it

From this checkout, run `sfx start --source` (or `.\sfx start --source` before
command registration). Source development requires the pinned Electron dependency;
see [desktop setup](../desktop/README.md). The separate Windows review build is
`artifacts/desktop-sign-in-implementation-2026-10-13/package/win-unpacked/SideFX.exe`.
Launch that executable directly to inspect the packaged version. This review build
does not replace the installed app or publish a release.

The desktop restores the actual configured endpoint from `SFX_API_ENDPOINT`, the
selected user-session profile, or the installed API configuration. With no valid
configuration, it opens an empty **Choose your workspace** screen. Enter the HTTPS
API address supplied by the workspace administrator, then enter credentials in the
app. The slide's illustrative endpoint is not a default. Selecting an address is
local validation, not a connectivity test.

**Continue with local drafts** keeps the provider/circuit authoring and snapshot
import workflows available without remote authentication. Protected transport
stays closed. Use **Workspace → Sign in / Change workspace** to connect later.

## Authentication and recovery

On October 31, 2026 the packaged Windows candidate verified sign-in, restart and logout on both existing staging and `sfx-api-test`. Each host rejected the revoked token with HTTP 401. On the test API, Explorer then received HTTP 404 for its region read. The middle pane displayed `UI_REGION_CONTENT_INVALID` and could not offer Observe. [Recorded desktop and HTTP results](analysis/desktop-session-2026-10-31.json)

| State | Behavior |
| --- | --- |
| Signing in | The main process checks the workspace's identity route without credentials. On the declared API it sends the password once to `POST /sfx/v1/session`. Existing identity hosts continue to receive `POST /auth/v1/login`. |
| Verifying session | Both fresh and restored sessions require a remote read. The declared API returns the user, session, principal and session expiry at `GET /sfx/v1/session`. Its credentials are scoped to the selected workspace. Existing identity hosts verify the realm at `GET /auth/v1/session`. |
| Rejected credentials | Generic message; username and endpoint remain, password clears and receives focus. |
| Saved session unavailable | Keep the encrypted session. **Try again** verifies it without a new login. A failed fresh login requires password re-entry. |
| Expired / rejected session | A modal blocks the workspace. Expiry copy appears only for established expiry; other rejection uses neutral sign-in-again copy. |
| Protected storage unavailable | Explain how to unlock/configure OS credentials. No plaintext fallback. The shared auth implementation still revokes a newly issued session if saving fails, with an explicit message if that revocation is unconfirmed. |
| Workspace service refusal | A downstream 401 suspends transport and triggers identity verification. If identity remains valid, show a service-access message and require an explicit retry; no repeated reload/sign-in loop. Project 403 responses explain missing workspace permission separately. |
| Sign-out | Remove the local session through the shared lifecycle. Distinguish confirmed server revocation from local removal with unconfirmed revocation; failure to remove the local session is not presented as success. |

`window.sidefx` retains `status`, `connect`, `login`, `verify`, and `logout`. The new
`onSessionRequired` subscription carries only a normalized reason. Bearer tokens,
authenticated requests and expiry enforcement remain in the Electron main process.
The renderer has no token storage, Node access or credential transport of its own.
Windows uses the existing DPAPI session store. Mac/Linux use Electron safeStorage
only when encryption is available and the selected backend is not `basic_text`.

The native transport gate checks the current session before every protected
request. Session changes abort active responses/streams; every captured project
job also carries its verification generation. An old job cannot continue admission
after revalidation, even if the stored token is unchanged. Redirects stay disabled.

## Context and accessibility

Same-endpoint, same-principal reauthentication retains in-memory provider/circuit
drafts, project drafts, the selected desktop view and Explorer navigation URLs
(including run, child, detail and layout). Protected frames unload while locked;
after verification they reopen by reading their retained URLs. Local pending
network callbacks are invalidated. No mutation or circuit Run is replayed.
Project reviews are invalidated and protected project data stays behind an explicit
**Refresh live** access check. Refresh the live basis, explicitly rebase and review
before submitting again. Previously started remote runs may still be
executing; inspect their recorded run references before any explicit retry.

A different endpoint or principal clears drafts, imported profiles/snapshots,
project selection/search and project-owned circuit tabs before the new workspace
opens. Sign-out clears that context too. Context is in memory, not persisted for
another login or an app restart. The protected background is hidden while the
dialog is open to avoid disclosing the previous principal's data.

Forms support keyboard submission, persistent labels, a named password visibility
toggle, visible focus, announced statuses/errors and native dialog focus trapping.
Escape can enter local drafts on first run; it cannot dismiss contextual
reauthentication. Native Windows, Linux and Mac window chrome remains intact.

## Verification and limits

- `node desktop/test/auth.mjs`: native policy and renderer state fixtures, including
  verification ordering, duplicate suppression, identity scope/expiry, saved-session
  outage preservation, failed-save revocation, endpoint isolation and paused-job
  refusal. No real identity service is used.
- `node desktop/test/auth-desktop.mjs`: Electron UI fixtures, keyboard/focus behavior,
  minimum-size layout, cross-principal draft isolation, saved-session restore and
  screenshots. Separately exercises the actual native identity/store lifecycle
  against a fixture service. If Linux safeStorage is unavailable it qualifies the
  refusal path, not successful persistence.
- Existing CLI, transport, Projects model, provider/circuit GUI and Projects GUI
  tests remain regression gates. `desktop verify` and `desktop verify --desktop`
  include the new suites. The shared `tools/sfx-api/auth.test.mjs` covers the reused
  identity lifecycle and a real Windows DPAPI round trip.

This turn's qualification is Windows x64. Screenshot comparisons use 1440×860 and
1000×680 content sizes and are saved under `desktop/.test-output/sign-in/`.
Windows source and unpacked-package sign-in fixtures, Projects fixtures, local
provider/circuit workflows, native import/export and the real DPAPI fixture
lifecycle passed. The shared auth suite passed all 12 tests. Review-package
evidence and hashes are retained in
`artifacts/desktop-sign-in-implementation-2026-10-13/`.
Native Linux, macOS arm64 and macOS x64 execution, manual screen-reader review on
all platforms, real API authentication, and human-observed live nested-run
acceptance remain separate validation. Fixtures do not establish those results.
The review package is an unsigned development build, not a public release.

## 0.2.2 release qualification

The release checks build new native NSIS, deb, AppImage and separate Mac DMGs.
Windows/Linux installer tests run the packaged sign-in, Projects and provider/circuit
suites after installation; Mac repeats them after same-version reinstall.
`desktop/test/auth-live.mjs` separately tests a packaged Windows application against
the real identity API using private stdin credentials and an isolated DPAPI profile.
It checks credential rejection, verification ordering, same-account reauthentication,
session restore and remote logout revocation without submitting a circuit run.

The first live release check caught a request-shape mismatch that fixtures had
missed: the existing API requires `identifier`, while the UI calls the field
Username. The desktop adapter now maps that field to `identifier`; the policy
fixture asserts the actual API request shape. Failed pre-fix artifacts are not
publication candidates. Human-observed execution and manual screen-reader review
remain explicitly pending for the development preview.
