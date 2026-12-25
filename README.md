# sfx-platform

Open the [documentation index](docs/README.md) for contracts, implementation guides,
Gherkin and evidence. The [Transform Agent guide](docs/transform-agent/README.md)
traces the mp3-editor failure to the recorded calls and proposed repairs.

## How we develop features

Start with [Contract-driven development in SideFX](docs/implementation-skills/contract-driven/README.md)
and [the repository instructions](AGENTS.md). People and agents use the same workflow
across Codex, Claude Code, OpenCode and GitHub Copilot. Define the observable behavior,
schema and declarations. Check them against independent evidence. For SEJ conversions,
compare the original and converted modules directly. Use fixtures to preserve specific
examples and regressions. Investigate through
Explorer, Run analysis and the catalogue's engineering screens so the work is visible.
Publish and activate declarations separately, check the served release, then verify an
authorized live path. Check saved circuit fixtures after reload in Maintenance.

The [visible SEJ verification design](docs/frontend-kernel/visible-conversion-verification.md)
starts with [a file's responsibilities and scenario circuits](docs/frontend-kernel/scenario-decomposition.md).
It describes how a reviewer should trace code to SEJ, compare behavior, find missing
logic and assess whether a proposed split improves the structure of the program.

## Open staging

Open the [staging Explorer](https://sidefx-web-staging.azurewebsites.net/circuit/explorer)
to sign in, open a capability, and observe a run. The browser gateway owns the session
cookie and sends workspace reads and run operations to the [GCP staging API](https://api-staging.sidefx.io/sfx/v1/session).
The browser stays on Azure. Desktop and CLI users with an existing Azure workspace
can select GCP with `sfx-api login --endpoint https://api-staging.sidefx.io`.
Sessions belong to their origin. Verify the selected account with `sfx-api whoami`.

The web release builds and deploys a frontend image on the existing Azure plan. Desktop
packages have a separate release. The old staging API slot is stopped. Desktop and the CLI use the independently hosted API. [Frontend release and signed-in browser evidence](docs/frontend-release.md)

The installed CLI and shared browser/desktop API client modules live in
[`clients/api`](clients/api/README.md). API hosting and deployment belong to
[`sfx-api`](https://github.com/BPMSoftwareSolutions/sfx-api).

## Governing documents

These govern the product. Every other document in this repository is a current guide, a
proposal, a dated record or a historical record, and none of them can change what these say.
Where another document disagrees, these are right and that document is the defect.

- [Product boundary and lifecycle contract](docs/sla/product-contract.md): component boundaries,
  invariants, ownership and the estate lifecycle.
- [Capability authoring SLA](docs/sla/authoring-sla.md): authoring invariants tied to run evidence,
  boundary ownership, forward-only progress, regression-based blockers and service objectives.
- [Platform service level agreement](docs/sla/product-sla.md) and its
  [SLO catalogue](docs/sla/slo-catalogue.json): what the platform surfaces promise and how they
  are measured. Run `node tools/slo/slo.mjs report` for qualified attainment.
- [Change admission contract](docs/sla/change-admission.md): how a candidate change is
  dispositioned before admission.

The [documentation index](docs/README.md) classifies every other document.

## Open the desktop

```powershell
sfx start
```

For a fresh checkout, run `.\sfx desktop register` from this directory first
(`./sfx desktop register` on Linux). This adds desktop commands to your existing
`sfx` launcher. Then use `sfx desktop install`, `sfx desktop setup`, and `sfx start`.
You can also use `.\sfx start` directly from this directory once the runtime is ready.
See [desktop commands and packaging](desktop/README.md) for prerequisites,
verification, Windows/Linux packaging, and explicit tool selection.

**Run observation:** Explorer follows the remote workspace's authenticated
`/events` feed. Its estate look draws every capability a run executes, nested
children and grandchildren included, as admissions and returns arrive; live
activity never waits for database ingestion or readers. See the
[capability console guide](docs/implementation-skills/capability-maintenance/README.md).

## Desktop security, credential vault and OS keychains

The desktop stores the **signed-in user's API session**, using the operating
system to protect its bearer token at rest. The remote identity service issues,
validates and revokes that session. All three desktop platforms reuse the same
[session contract](clients/api/session-store.mjs) and
[authentication lifecycle](clients/api/auth.mjs); the
[desktop adapter](desktop/src/session.mjs) selects storage and enforces remote
verification before opening the workspace.

There are three separate kinds of secret:

| Secret | Owner and lifetime |
| --- | --- |
| Sign-in password | Entered in the desktop form, sent through the restricted native bridge to the main process, and submitted to the identity service. The input clears immediately and the desktop does not save the password. |
| User session token | Returned by the identity service, saved in the OS-protected store below, and held in main-process memory while the verified connection is active. It is never returned through the renderer bridge or saved in renderer local storage. |
| Capability/provider credentials | Belong to the remote workspace's SDA vault and are consumed by its execution environment. Desktop sign-in does not download that vault or its keys. The local provider editor accepts secret references; it does not implement an arbitrary-secret vault editor. |

The server vault used by `store-credential` and the desktop session store have
separate ownership and lifecycles. Signing out of the desktop removes its local
session; it does not delete a provider credential from the remote vault. Installer
signing credentials also belong to the release infrastructure, not this user store.

### Process and credential flow

```mermaid
flowchart LR
    UI["Sandboxed desktop renderer"] -->|"Fixed login / verify / logout IPC"| Main["Electron main process"]
    UI -->|"Authenticated loopback requests"| Host["Local HTTP host"]
    Host -->|"Require verified user session"| Main
    Main <-->|"Protect / unlock session"| Store["OS-backed local session store"]
    Main <-->|"HTTPS login / session / logout"| Identity["Remote identity service"]
    Main -->|"Authenticated API requests"| API["Remote SDA + API"]
    API --> Vault["Remote capability credential vault"]
```

The [main process](desktop/src/main.mjs) owns identity and native storage. It
serves packaged UI files through an ephemeral `127.0.0.1` port with a random
32-byte `sidefx-desktop` HttpOnly, SameSite=Strict cookie in an in-memory Electron
session. This cookie authorizes access to the local host; it is a different secret
from the remote bearer token. The [host](desktop/src/server.mjs) checks the exact
Host header, cookie and cross-site request status; writes also require the local
Origin and JSON content type. Native transport adds remote authorization headers.

The renderer runs with sandboxing, context isolation and web security enabled,
with Node integration disabled. The [preload bridge](desktop/src/preload.cjs)
exposes fixed operations, and native handlers validate the sending window, main
frame and exact local URL. Remote renderer requests, navigation, popups, webviews
and downloads are blocked. Only same-origin fullscreen is permitted by the
[permission policy](desktop/src/permissions.mjs). There is no generic native
secret-read or arbitrary HTTP operation exposed to renderer code. Transport
diagnostics include route, timing, status and normalized error codes; they exclude
request headers, query strings, bodies, credentials and upstream exception text.

### Storage by operating system

| OS | Implemented protection | Default desktop session directory |
| --- | --- | --- |
| Windows | PowerShell `PSCredential` export/import using Windows DPAPI. The encrypted file is `<key>.dpapi.xml`; desktop uses the same store as the installed `sfx` / `sfx-api` CLI. | `%LOCALAPPDATA%\sfx\user-sessions` |
| macOS, Apple silicon and Intel | Electron `safeStorage.encryptString` / `decryptString`; macOS Keychain protects the application's encryption key. Session ciphertext is in `<key>.encrypted` files, rather than one manually managed Keychain item per desktop session. | `~/Library/Application Support/SideFX/sessions` |
| Linux | Electron `safeStorage` with the available desktop secret backend, such as `gnome-libsecret` or KWallet. The adapter refuses unavailable encryption and the `basic_text` backend. Session ciphertext is in `<key>.encrypted` files. | `$XDG_CONFIG_HOME/SideFX/sessions`, or `~/.config/SideFX/sessions` |

Windows' [DPAPI-backed credential export](https://learn.microsoft.com/en-us/powershell/module/microsoft.powershell.utility/export-clixml#example-3-encrypt-an-exported-credential-object-on-windows)
is tied to the Windows user and computer. This implementation uses
[the PowerShell helper](clients/api/session-store.ps1), not Windows Credential
Manager or Electron's Windows `safeStorage` backend. Session JSON travels to the
helper through private stdin and is read back through captured stdout; the secret
is not a command-line argument. The helper writes through a temporary file and
renames it into place.

For macOS/Linux, the pinned Electron version is recorded in
[desktop/package.json](desktop/package.json). The adapter uses the synchronous
[safeStorage APIs](https://www.electronjs.org/docs/latest/api/safe-storage#platform-specific-key-providers)
after Electron is ready. SideFX delegates encryption-key creation and custody to
the OS backend; it does not ship a hardcoded encryption key or implement its own
cipher. macOS Keychain access can prompt or require unlocking. Linux needs a
working, unlocked desktop secret service; installing `libsecret-1-0` alone does
not establish one. GNOME and KDE environments can have different backend behavior.

The macOS/Linux directory derives from
[Electron's `userData` path](https://www.electronjs.org/docs/latest/api/app#appgetpathname).
`SFX_DESKTOP_USER_DATA` overrides that app directory. On Windows, the shared
credential directory instead follows `SFX_SESSION_HOME`; changing desktop
`userData` does **not** relocate the DPAPI store. Isolated Windows tests set both
variables so they cannot use the installed user's profile. Neither override
changes the selected encryption mechanism.

**CLI interoperability is platform-specific.** Windows shares sessions when the
CLI and desktop use the same Windows user, session root and endpoint. The shared
CLI module's macOS default adapter uses `/usr/bin/security` generic-password
items under `sfx-cli-user-session`; the desktop replaces that adapter with Electron
safeStorage and its own profile directory. These are separate stores. The default
Node CLI native-store adapter rejects Linux; the Linux desktop supplies the
safeStorage adapter explicitly. A working desktop login therefore does not imply
that an independently installed Linux/macOS CLI shares its session.

### Files, identity scope and key custody

Each session directory contains:

| File | Contents and protection |
| --- | --- |
| `selected.json` | Plain JSON: selected endpoint and `authentication: "user"`. No bearer token. |
| `<sha256(endpoint)>.json` | Plain JSON: endpoint, realm, principal ID, session ID, expiry, opaque credential key and active/signed-out state. These identifiers are not encrypted. |
| `<key>.dpapi.xml` or `<key>.encrypted` | OS-protected JSON containing the bearer token and matching endpoint, realm, principal, session and expiry fields. |
| `<sha256(endpoint)>.json.lock` | Temporary exclusive login/logout lock containing a process ID; no credential. |

`<key>` is the SHA-256 of the JSON tuple
`[endpoint, realm, principalId, sessionId]`. It is a **storage identifier, not an
encryption key**. On read, the shared store checks the decrypted identity fields
against the profile, recomputes this identifier, and checks expiry. Copying a
profile or changing an endpoint is not a supported way to move a session.

Metadata is written through a temporary file and rename. On macOS/Linux, the
adapter requests mode `0700` for newly created session directories and `0600` for
new credential files; JSON writes request the same private file mode. Those
creation modes do not repair permissions on an existing directory. Every save
must successfully decrypt and read back the token and endpoint before the profile
is marked active. If saving fails, the implementation attempts to remove the new
credential and the authentication layer attempts to revoke the newly issued
server session.

### Login, restore, expiry and sign-out

1. **Select a workspace.** Remote endpoints require HTTPS and reject embedded
   credentials, query strings and fragments. Explicit local development can opt
   into one exact `http://localhost:<port>` or `http://127.0.0.1:<port>` origin via
   `--endpoint`; it does not enable arbitrary HTTP workspaces.
2. **Sign in.** Main-process code submits the password once to
   `POST /sfx/v1/session`. It validates the returned bearer token, realm, principal,
   session and expiry before storage. A replacement login revokes the previous
   saved session before replacing its credential. A failed save cannot be reported
   as a durable login; `LOGIN_INCOMPLETE` means revocation of the new session could
   not be confirmed.
3. **Verify before entry.** Both a fresh login and a restored session must pass
   `GET /sfx/v1/session` with matching realm, principal and session plus a valid
   expiry. Local `session-available` metadata alone never unlocks the estate.
   An identity-service outage preserves the saved credential for explicit retry.
4. **Use the verified connection.** The token is cached in main-process memory to
   avoid reopening native storage on every poll. Each protected request checks
   current profile identity and expiry. Changes invalidate the connection and
   abort active requests/streams; a downstream 401 requires identity verification.
   Previously captured jobs cannot resume with an old verification generation.
   Auth recovery does not replay a Run or mutation. Desktop always requests user
   authentication and never falls back to `SFX_API_TOKEN` or a machine credential.
5. **Sign out.** The lifecycle requests `POST /sfx/v1/session/logout`, deletes the local
   protected credential, and replaces the profile with signed-out metadata.
   `REVOKED` confirms remote revocation; `LOCAL_SESSION_REMOVED` with
   `remoteRevocationConfirmed: false` means local deletion succeeded but remote
   revocation was not confirmed. A storage/deletion failure is an error, not a
   successful sign-out. Endpoint selection remains, preventing machine fallback.

Quitting the app ends its in-memory connection, but intentionally retains the
saved session for a later remotely verified restore. Sign-out deletes the session
credential; it does not delete the OS's DPAPI key material or Electron's shared
safeStorage encryption key. Quitting, uninstalling, or
manually deleting files is not the same as confirmed server logout. On macOS,
closing the window keeps the app running; **Quit** ends the process. Different
accounts/workspaces and explicit sign-out clear private UI context; see the
[sign-in and recovery guide](docs/desktop-sign-in.md).

### Recovery and security limits

| Symptom | Action and meaning |
| --- | --- |
| `SECURE_SESSION_STORE_UNAVAILABLE` | Unlock/configure the OS store and retry. On Windows, use the owning Windows account and profile. On macOS, check Keychain access. On Linux, check the desktop secret-service session. The app does not downgrade to plaintext. |
| `SESSION_EXPIRED`, `SESSION_REJECTED` or `SESSION_SCOPE_INVALID` | Sign in again to the intended workspace; do not edit identity metadata to bypass the check. Scope mismatch can reflect corrupted or mismatched profile/credential data. |
| `IDENTITY_UNAVAILABLE` | Restore connectivity and explicitly retry verification. This is not proof that the saved credential is invalid. |
| `LOGIN_OPERATION_IN_PROGRESS` | Wait for the owning operation. For a stale file lock after a crash, first confirm no login/logout process still owns that endpoint, then remove only its `.lock` file. |
| Remote revocation unconfirmed | Local removal is not evidence of server revocation. Follow the workspace's session-revocation process if the remaining session must be invalidated immediately. |

Encryption protects stored tokens, but active authentication requires plaintext
in native process memory. Clearing a JavaScript password variable is not a secure
memory-erasure guarantee. DPAPI does not isolate the token from other programs
running as the same Windows user; macOS/Linux protection depends on their keychain
access controls and backend. This is not a guarantee against a compromised OS or
Electron main process. The packaged renderer is trusted application code even
though its native interface is restricted.

Session profiles expose the metadata listed above; a filename hash does not make
it secret. There is no desktop-managed master password, cloud keychain sync,
credential export/import, independent key-rotation workflow, or refresh-token
renewal in this implementation. Server session expiry requires reauthentication.
Installer signing/notarization proves package provenance and is documented
separately in [Windows signing](docs/desktop-windows-signing.md) and
[macOS packages](docs/desktop-macos.md); it does not itself prove credential storage.

### Verification evidence

| Check | What it establishes |
| --- | --- |
| [Shared authentication tests](clients/api/auth.test.mjs), `node --test clients/api/auth.test.mjs` | Scope mismatch refusal, metadata-only profiles, failed-save revocation, replacement/logout semantics, concurrency and no machine fallback. Includes a real DPAPI round trip on Windows; that test skips on other OSs. The CLI macOS helper test uses a simulated process runner. |
| [Desktop policy tests](desktop/test/auth.mjs), `node desktop/test/auth.mjs` | Remote-verification ordering, expiry, in-flight request invalidation, identity transitions and recovery without replay, using fixture identity services. |
| [Electron sign-in tests](desktop/test/auth-desktop.mjs) | Packaged/source UI behavior and actual native storage when available. On Linux without usable storage, the recorded result proves refusal, not successful encrypted persistence. |
| [Mac runtime](desktop/test/mac-runtime.mjs) and [installed-package checks](desktop/test/mac-installed.mjs) | Native arm64/x64 storage, restart/reinstall restore, no plaintext token in session files, logout deletion and unavailable-store refusal against fixture identity responses. |

Live identity checks require separate evidence. Fixture results cover only the
tested cases. Consult each package's native qualification receipt for the tested
OS, keyring, architecture, source and actual result. This description makes no
claim of a new desktop release or fresh native qualification.

## Current surface and release

The browser and the packaged desktop share the Explorer assets under `live-circuit/circuit`. They mount their own workspace panes. The hosted gateway and desktop client map supported workspace reads to the declared API. An unpublished read or subscription reports its refusal. The API owns session creation, kernel dispatch, run execution and evidence.

The frontend image deploys to `sidefx-web-staging`. Desktop installers publish independently after native qualification. The installed CLI sends admissions to `/sfx/v1/runs` and follows individual runs by SSE. [Frontend release and cutover evidence](docs/frontend-release.md)

## Documentation

- [Documentation index](docs/README.md) — governing documents first, then current guides,
  proposals, dated records and historical records
- [Desktop security, credential vault and OS keychains](#desktop-security-credential-vault-and-os-keychains) — storage by OS, process boundaries, session lifecycle, recovery and verification
- [Implementation skills](docs/implementation-skills/README.md) — durable Markdown for live-app
  inspection, Estate implementation and the flight review/recording/evaluation workflow
- [Agent framework and semantic IDE direction](docs/semantic-agent-ide-direction.md) — estate-defined
  programs, shared semantic objects, provider ownership and the first live IDE slice
- [Frontend release](docs/frontend-release.md)
- [Declared API and identity](https://github.com/BPMSoftwareSolutions/sfx-api)
- [Windows CLI login client](docs/cli-login-client.md)

## Historical documents

The composite staging host retired on 2026-11-01. Its runbooks, verification and session
contract are marked historical and listed in the [documentation index](docs/README.md).
The retired website documents are also retained as historical records, each marked at the top:
[`website-design-spec.md`](docs/website-design-spec.md), [`architecture.md`](docs/architecture.md),
[`visual-integration-audit.md`](docs/visual-integration-audit.md),
[`media-operations.md`](docs/media-operations.md). Their subjects are the retired Next.js website;
its code was removed under P5 on 2026-10-07.
