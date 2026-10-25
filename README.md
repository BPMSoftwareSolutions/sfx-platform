# sfx-platform

The SideFX **Live Circuit Platform**: the Explorer and its live circuit, the capability readers
that feed it, and the composite image that serves and releases them.

The platform serves `/` (home) and the workspace at `/circuit/explorer`; `/circuit` redirects
there. Observe requires a signed-in principal, runs are attributed to that principal, and their
evidence is captured durably through the identity host. Releases to the Azure staging slot are
automatic: every watched push runs the release contract — composite build and deploy, public
boundaries, real browser sign-in/Observe/replay, restart and vault proof, and external CLI follow
— and rolls back on a failed critical gate. Desktop publication, Windows client checks and
post-release qualification run independently.

> **Legacy website retired.** The `www.sidefx.io` Next.js website is retired and its code was
> removed under P5 (2026-10-07). Staging serves one composite image with no website; the gateway
> owns `/robots.txt`, and the website's routes answer 404. Website-era documents are retained as
> historical records and are marked as such. See the
> [revamp plan](docs/live-circuit-platform-revamp.md) for decisions D2–D3 and phases P0–P6.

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

**Estate monitoring:** Live subscribes to the remote workspace's authenticated
`/events` feed. Admissions and returns update invoked capabilities and nested
calls directly; live activity never waits for database ingestion or readers.
See [the monitoring architecture](docs/desktop-estate-monitoring.md) for delivery,
reconnect behavior and the browser-to-Estate acceptance procedure.

## Desktop security, credential vault and OS keychains

The desktop stores the **signed-in user's API session**, using the operating
system to protect its bearer token at rest. The remote identity service issues,
validates and revokes that session. All three desktop platforms reuse the same
[session contract](tools/sfx-api/session-store.mjs) and
[authentication lifecycle](tools/sfx-api/auth.mjs); the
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
[the PowerShell helper](tools/sfx-api/session-store.ps1), not Windows Credential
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
   `--endpoint`; it does not enable arbitrary HTTP workspaces. See
   [local desktop connections](docs/local-desktop-estate.md).
2. **Sign in.** Main-process code submits the password once to
   `POST /auth/v1/login`. It validates the returned bearer token, realm, principal,
   session and expiry before storage. A replacement login revokes the previous
   saved session before replacing its credential. A failed save cannot be reported
   as a durable login; `LOGIN_INCOMPLETE` means revocation of the new session could
   not be confirmed.
3. **Verify before entry.** Both a fresh login and a restored session must pass
   `GET /auth/v1/session` with matching realm, principal and session plus a valid
   expiry. Local `session-available` metadata alone never unlocks the estate.
   An identity-service outage preserves the saved credential for explicit retry.
4. **Use the verified connection.** The token is cached in main-process memory to
   avoid reopening native storage on every poll. Each protected request checks
   current profile identity and expiry. Changes invalidate the connection and
   abort active requests/streams; a downstream 401 requires identity verification.
   Previously captured jobs cannot resume with an old verification generation.
   Auth recovery does not replay a Run or mutation. Desktop always requests user
   authentication and never falls back to `SFX_API_TOKEN` or a machine credential.
5. **Sign out.** The lifecycle requests `POST /auth/v1/logout`, deletes the local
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
| [Shared authentication tests](tools/sfx-api/auth.test.mjs), `node --test tools/sfx-api/auth.test.mjs` | Scope mismatch refusal, metadata-only profiles, failed-save revocation, replacement/logout semantics, concurrency and no machine fallback. Includes a real DPAPI round trip on Windows; that test skips on other OSs. The CLI macOS helper test uses a simulated process runner. |
| [Desktop policy tests](desktop/test/auth.mjs), `node desktop/test/auth.mjs` | Remote-verification ordering, expiry, in-flight request invalidation, identity transitions and recovery without replay, using fixture identity services. |
| [Electron sign-in tests](desktop/test/auth-desktop.mjs) | Packaged/source UI behavior and actual native storage when available. On Linux without usable storage, the recorded result proves refusal, not successful encrypted persistence. |
| [Mac runtime](desktop/test/mac-runtime.mjs) and [installed-package checks](desktop/test/mac-installed.mjs) | Native arm64/x64 storage, restart/reinstall restore, no plaintext token in session files, logout deletion and unavailable-store refusal against fixture identity responses. |

These are distinct from [live identity checks](desktop/test/auth-live.mjs).
Fixture success is not evidence of real-service login or every Linux keyring/OS
combination. Consult each package's native qualification receipt for the tested OS,
architecture, source and actual result; this architecture description does not
claim a new desktop release or fresh native qualification.

## Current surface

- **Home** — `/` serves the platform home page from the circuit host; `/circuit/home` is the same page.
- **Explorer** — `/circuit/explorer`: declared navigation from the installed estate, the database
  circuit, live/replay run controls, the run report and Evidence context tabs, and Observe for a
  signed-in principal; provider drill-downs show the complete involvement profile and stage
  change documents for the provider writer.
- **Objective row** — above the run bar: describe an objective by text or dictation (the prompt
  shell's mic icon and voice status) and press **Run** to execute
  `request-capability-from-objective-v3`; the circuit follows that run, the
  requested-capabilities strip sits under it with honest attribution, and Play speaks the
  summary's spoken text (machine payloads are never read aloud; the on-screen text stays
  verbatim).
- **Circuit host** — observer feed, per-run SSE, run attribution, capability details and scenario
  readers, all served through the gateway.
- **Identity** — sign-in, session validation, and durable run evidence (pinned identity host and
  generated DAL) behind private service credentials.
- **Staging** — `sidefx/staging` in `sidefx_group`. Accepted release identity and
  gate evidence are retained by the [critical staging workflow](.github/workflows/staging.yml);
  see the [release runbook](docs/automatic-staging-deployment.md).

## Repository layout

| Path | Holds |
| --- | --- |
| `desktop/` | SideFX desktop, `sfx` desktop commands, verification and native packages |
| `live-circuit/` | Explorer, circuit host/observer, run API, browser session transport, evidence store |
| `deploy/sda-kernel/` | gateway, composite packaging, host identity/retrieval policy, identity-login contract |
| `deploy/staging/` | release, acceptance, finish and rollback tooling |
| `tools/` | local Live Circuit stack and verification scripts |
| `infra/` | Azure bindings and release authorization |
| `docs/` | platform plans, runbooks and retained evidence |

## Running locally

[`tools/live-circuit/start-local.mjs`](tools/live-circuit/README.md) starts an observer and Run API
against a built [`scenario-driven-architecture`](https://github.com/BPMSoftwareSolutions/scenario-driven-architecture)
API and an [`sfx-embody`](https://github.com/BPMSoftwareSolutions/sfx-embody) estate whose
`sfx.config.json` selects an admitted installed kernel. It changes nothing else — no SDA source,
estate configuration, database or Azure. Sign in through the staging HTTPS origin (or a configured
local identity host) and view the circuit on localhost; the sign-in gate stays enabled.

The local stack requires a previously built SDA API and an admitted kernel. It deliberately has no
embedded checkout paths and is not part of the staging image.

## Releasing

[Automatic staging releases](docs/automatic-staging-deployment.md): only watched paths restart
staging; `docs/`, this README and other unrelated changes do not.

[`staging-checks.yml`](.github/workflows/staging-checks.yml) qualifies SDA + API + webapp.
Its successful main run starts [`staging.yml`](.github/workflows/staging.yml): composite build
and deploy → smoke → observability → live browser → retained evidence → confirmed restart with
unchanged vault → durable-run reopen → external API/CLI follow → finish (accept or roll back).
Receipts are retained in `artifacts/staging/` and [`docs/releases/`](docs/releases/).

[Desktop publication](.github/workflows/desktop-release.yml),
[Windows client checks](.github/workflows/client-checks.yml), and
[post-release qualification](.github/workflows/post-release-qualification.yml) run separately.
Their failures cannot block or roll back the critical release. Native desktop qualification
and signing remain required for desktop publication.

## Documentation

- [Desktop security, credential vault and OS keychains](#desktop-security-credential-vault-and-os-keychains) — storage by OS, process boundaries, session lifecycle, recovery and verification
- [Implementation skills](docs/implementation-skills/README.md) — durable Markdown for live-app
  inspection, Estate implementation and the flight review/recording/evaluation workflow
- [Agent framework and semantic IDE direction](docs/semantic-agent-ide-direction.md) — estate-defined
  programs, shared semantic objects, provider ownership and the first live IDE slice
- [Revamp plan](docs/live-circuit-platform-revamp.md) — what the platform is, phases P0–P6 and the
  decisions that retired the website
- [Automatic staging deployment](docs/automatic-staging-deployment.md) — the release contract and
  the current accepted release
- [Staging deployment runbook](docs/live-circuit-staging-deployment.md)
- [Browser session contract](docs/live-circuit-browser-session.md)
- [Identity host and login](deploy/sda-kernel/identity-login.md)
- [Windows CLI login client](docs/cli-login-client.md)
- [Run evidence plan](docs/run-evidence-implementation-plan.md) and its
  [reconnaissance and execution analysis](docs/run-evidence-plan/analysis/README.md)
- [Explorer run-evidence design (E1)](docs/explorer-run-evidence-design.md)
- [Flight recording](docs/sfx-flight-recording/intent.md) — intent, research and implementation plan

## Retired website documents

Retained as historical records, each marked historical at the top:
[`website-design-spec.md`](docs/website-design-spec.md), [`architecture.md`](docs/architecture.md),
[`visual-integration-audit.md`](docs/visual-integration-audit.md),
[`capability-execution.md`](docs/capability-execution.md),
[`capability-readiness.md`](docs/capability-readiness.md),
[`media-operations.md`](docs/media-operations.md). Their subjects are the retired Next.js website;
its code was removed under [P5](docs/live-circuit-platform-revamp.md) on 2026-10-07.
