# Desktop sign-in

Since 2026-12-06 the desktop signs in through the [one shell](app-parity/README.md)'s sign-in sheet, the same
sheet the web app draws. It replaced the desktop's own dialog, implemented 2026-10-13 from the six-slide design in
`artifacts/desktop-sign-in-design-2026-10-13/`. The session policy is unchanged: tokens, verification and the
protected store stay in the Electron main process. Windows, Linux and both Mac architectures use the same sheet
and session policy.

## Try it

From this checkout, run `sfx start --source` (or `.\sfx start --source` before
command registration). Source development requires the pinned Electron dependency;
see [desktop setup](../desktop/README.md). The separate Windows review build is
`artifacts/desktop-sign-in-implementation-2026-10-13/package/win-unpacked/SideFX.exe`.
Launch that executable directly to inspect the packaged version. This review build
does not replace the installed app or publish a release.

Signing in to the desktop asks for three things: the workspace's URL (**Workspace API**), a username and a password.
This differs from the [CLI](cli-login-client.md), which asks for no URL. Older records that say the desktop was
signed in "through the `sfx login` session" describe a test arrangement. Only on Windows do the two share a store.

The desktop restores the actual configured endpoint from `SFX_API_ENDPOINT`, the
selected user-session profile, or the installed API configuration, and shows it in **Workspace API**. With none of
them, the field shows the client's default address. When the configured address is not valid, the field is empty.
The app opens Explorer at its address with the sheet over
it. **Change** edits the workspace; enter the HTTPS API address supplied by the workspace administrator, then the
credentials. The app refuses an address that is not HTTPS. Choosing an address is local validation, not a
connectivity test.

The URL belongs to signing in. Once signed in, run a capability by name. When one fails, repair it where it is;
[changing the URL is never the fix](sla/product-contract.md#calling-a-capability-needs-no-endpoint).

**Continue with local drafts**, on the sheet, opens Providers. Providers and Build need no session, so their
authoring and import work without one. Protected transport stays closed. Use **File → Change workspace**, or
the Workspace page's **Sign in**, to connect later.

## Authentication and recovery

On October 31, 2026 the packaged Windows candidate verified sign-in, restart and logout on both existing staging and `sfx-api-test`. Each host rejected the revoked token with HTTP 401. On the test API, Explorer then received HTTP 404 for its region read. The middle pane displayed `UI_REGION_CONTENT_INVALID` and could not offer Observe. [Recorded desktop and HTTP results](analysis/desktop-session-2026-10-31.json)

| State | Behavior |
| --- | --- |
| Signing in | The main process checks the workspace's identity route without credentials. On the declared API it sends the password once to `POST /sfx/v1/session`. |
| Verifying session | Both fresh and restored sessions require a remote read. The declared API returns the user, session, principal and session expiry at `GET /sfx/v1/session`. Its credentials are scoped to the selected workspace. A page's read that reaches the desktop host before the restored session is verified waits for that verification and is not refused. The first page a launch opens reads at once (Maintenance, the API catalogue). Only a session that is not available is refused (`DESKTOP_SIGN_IN_REQUIRED`). |
| Signing in | One sign-in at a time: the sheet's **Sign in** is disabled while one is under way, and a second submit starts nothing. |
| Rejected credentials | Generic message; username and endpoint remain, password clears and receives focus. |
| Saved session unavailable | Keep the encrypted session. The sheet says the identity service is unavailable. **View → Reload** verifies it again without a new login. A failed fresh login requires password re-entry. |
| Expired / rejected session | The sheet stands over the page, which takes no input beneath it. Expiry copy appears only for established expiry; other rejection uses neutral sign-in-again copy. |
| Protected storage unavailable | Explain how to unlock/configure OS credentials. No plaintext fallback. The shared auth implementation still revokes a newly issued session if saving fails, with an explicit message if that revocation is unconfirmed. |
| Workspace service refusal | A downstream 401 suspends transport and triggers identity verification. The shell checks the session again before asking for anything. If identity remains valid, no sheet appears and the page reports the refused read itself; nothing reloads and no sign-in loop starts. Project 403 responses explain missing workspace permission separately. |
| Sign-out | Remove the local session through the shared lifecycle. Distinguish confirmed server revocation from local removal with unconfirmed revocation, which the sheet states; failure to remove the local session is not presented as success. |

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

Each page holds its own state, in its own window. A page holding a person's local draft (Providers, Build,
Projects) keeps it through a sign-in of the same principal: the shell's sheet closes over the same page, which
neither reads nor writes on its own. Projects invalidates its reviews and keeps protected project data behind an
explicit **Refresh live** access check. Refresh the live basis, explicitly rebase and review before submitting
again. Previously started remote runs may still be executing; inspect their recorded run references before any
explicit retry. Every other page loads again at its address after a sign-in, and reads under the session.

A session verified for another principal is another person's. The app loads every window's page again, so no
draft, imported contract or snapshot, or read of the previous principal stays on screen. A page's state is in
memory, not persisted for another login or an app restart. While the sheet stands, the page beneath takes no input.

The sheet supports keyboard submission, persistent labels, a named password visibility toggle, visible focus and
announced statuses and errors. It keeps keyboard focus: Tab past its last control comes round to its first. Escape
does not put it away while the page needs a session. Native Windows, Linux and Mac window chrome remains intact.

## Verification and limits

- `node desktop/test/auth.mjs`: native policy and renderer state fixtures, including
  verification ordering, duplicate suppression, identity scope/expiry, saved-session
  outage preservation, failed-save revocation, endpoint isolation and paused-job
  refusal. No real identity service is used.
- `node desktop/test/auth-desktop.mjs`: the shell's sheet in Electron over IPC fixtures that keep main's
  contract: HTTPS refusal, one sign-in at a time, the page inert beneath the sheet, keyboard/focus behavior,
  minimum-size layout, same-principal draft kept, cross-principal isolation, identity outage and Reload, service
  refusal without a reload loop, unconfirmed revocation, saved-session restore and screenshots. Separately exercises the actual native identity/store lifecycle
  against a fixture service. If Linux safeStorage is unavailable it qualifies the
  refusal path, not successful persistence.
- Existing CLI, transport, Projects model, provider/circuit GUI and Projects GUI
  tests remain regression gates. `desktop verify` and `desktop verify --desktop`
  include the new suites. The shared `clients/api/auth.test.mjs` covers the reused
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
