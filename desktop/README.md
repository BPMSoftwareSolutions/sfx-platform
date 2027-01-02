# SideFX desktop milestone

Electron hosts the existing dependency-free Explorer, its live nested execution renderer and its authenticated transports. Desktop dependencies and packaging are isolated here. No staging path, SDA behavior, semantic schema or estate declaration changes are required.

## Standalone workspace API

The native transport uses the [SideFX API interface](https://github.com/BPMSoftwareSolutions/sfx-api/blob/ae0f01df5ac2b3ff57f1d74f67bff4ea82b84835/authorities/sidefx-api-interface.v1.json).
The base path is `/sfx/v1`. Explorer keeps its UI in the package.

| Desktop action | Declared operation under the base path |
| --- | --- |
| Sign in, verify, sign out | `POST /session`, `GET /session`, `POST /session/logout` |
| List and open a capability | `GET /circuits`, `GET /circuits/{capabilityId}/details`, `GET /circuits/{capabilityId}/scenario` |
| Read page, crosswalk, provider inspection | `GET /pages`, `GET /crosswalks/{crosswalkId}`, `GET /providers/{providerId}/inspection` |
| Admit and inspect a run | `POST /runs`, `GET /runs/{runId}` and its `output`, `graph`, `delivery`, `events` and `events/stream` subpaths |
| Read retained evidence | `GET /retained-runs/{runId}` and its `events` subpath |

An unavailable operation reports its own refusal. The global observer feed and
the per-run stream are distinct. The declared API exposes the latter.

## Run and package

Open SideFX with `sfx start`. Desktop development uses the same `sfx` command as
login and capability operations. Run these commands from any directory after the
one-time registration below:

```sh
sfx desktop install
sfx desktop setup
sfx desktop verify
sfx start
sfx desktop verify --desktop
sfx desktop dist windows
# On Linux:
sfx desktop dist linux
# On matching native Macs:
sfx desktop dist mac arm64
sfx desktop dist mac x64
```

From the repository root, register with `.\sfx desktop register` in PowerShell or
`./sfx desktop register` on Linux. This extends the existing `sfx` launcher and
preserves its other commands. If none exists, it creates a user launcher and tells
you which directory to add to PATH. Before registration, use `.\sfx` or `./sfx`
instead of `sfx` in the commands above. `sfx desktop help` lists the commands.

Development requires Node 22.12 or newer and pnpm 11.25 or newer. Registration can
select explicit tools with `--node <node executable> --pnpm <pnpm.cjs>` when PATH
contains an older or broken installation. Startup uses the downloaded Electron
runtime directly and does not invoke npm or pnpm. `sfx start` prefers this checkout,
then a standard installed app; `--installed` and `--source` select one explicitly.
The command stays open until the app closes. Registration binds the development
commands to this checkout; register again if you move it.

`sfx desktop install` uses the frozen lockfile and a repository-local pnpm store.
`sfx desktop setup` explicitly runs the project setup script to download the pinned
Electron runtime; it does not invoke pnpm's global shell setup command. Build
scripts for the unused Squirrel installer dependency are disabled. NSIS is the
Windows installer. Build Windows packages on Windows and Linux packages on Linux.

Public Windows releases require Azure Artifact Signing and verified signatures on
the installer, installed application and uninstaller. Local builds remain unsigned
unless signing is explicitly configured. See [Windows signing](../docs/desktop-windows-signing.md)
for the identity prerequisite, CI configuration and antivirus validation limits.

On Linux, install the GUI libraries listed in `build.deb.depends` in `package.json` before running from source or an AppImage. The `.deb` declares these dependencies for the package manager. This includes `libx11-xcb1` and `libxcb-randr0`, which Chromium loads dynamically and which a basic `ldd` check can miss. Renderer sandboxing stays enabled.

Windows reuses the installed `sfx-api` user session and DPAPI store. Select the workspace origin under Workspace or pass `--endpoint=https://…` to the executable. The URL is part of signing in to the desktop; it is never the fix for [a capability that fails](../docs/sla/product-contract.md#calling-a-capability-needs-no-endpoint). The desktop supports both the declared `open-api-session` operation and the existing identity service. It uses the same API to verify and revoke each session. Linux uses the shared identity lifecycle with Electron safeStorage and requires an unlocked Secret Service keyring.

The app hosts packaged files on an ephemeral authenticated loopback listener. Its random HttpOnly cookie is scoped to an in-memory Electron session. The renderer has no Node integration, runs in the sandbox with context isolation, and receives only fixed native operations. Tokens stay in the main process. Remote navigation, popups, downloads and permission requests are denied. The proxy preserves upstream errors and streaming events, never retries admission, and forwards only existing circuit reads and Run. No database or local kernel is bundled.

## Available workflows

The [desktop sign-in guide](../docs/desktop-sign-in.md) covers the new onboarding,
remote verification gate, saved-session recovery, reauthentication, context
isolation and qualification. Local session metadata alone never opens the estate.

- Connected Explorer: the capability console, the same as in the browser. Its five looks, levels, live Run, retained evidence and replay; the estate look draws every capability a run executes, nested children included. The frame stays mounted across desktop tabs, preserving run, selection, nested invocation and replay state.
Providers, Build, Projects and Services are drawn the same in the web app, from one source in `live-circuit/circuit/places/`. The desktop opens and saves their files through the operating system's dialogs; the web uses the browser's file picker and downloads.

- Provider workspace: generic form projection from a proposed `provider-configuration-contract` local profile. Open a contract of any provider kind; unknown field widgets fail explicitly. No contract ships with the desktop. Model instructions and model references can be drafted and compared locally. Secret values are not supported; only references.
- Circuit authoring: local Input → Event → Outcome with ordered execution operations and provider references. Validate the draft and export it through an explicit file dialog. Nothing is admitted, run or simulated; author a capability in the estate with `sfx capability author --dsl <file>`.
- Projects: live portfolio, project intent/readiness, task board/list and inspector, declared dependency impact, derived findings, completion review, imported snapshots and typed project/task changes. The existing project-tracking writer supplies actual receipts and semantic readback. See [Project Management](../docs/desktop-project-management.md) for authority limits and qualification.
- Screen/service map: all 43 cataloged screens and 186 direct interactions have an implementation status. Projects identifies its actual loopback adapter routes; the broader proposed `/api/ide/v1` facade and `/semantic/v1` services remain distinct.

Provider and circuit drafts are versioned planning documents and cannot be submitted. Project/task intents use the existing admitted project-tracking writer after a live read, schema validation and field review. Its fresh-read concurrency check has an explicitly disclosed race window because the writer has no atomic expected-version parameter. New task DONE, approval commands, field clearing and persisted issue authoring remain unavailable. No generic save operation exists. Token usage, vendor version, expanded prompts and response timing remain unavailable wherever the underlying run evidence does not supply them.

## First milestone acceptance

1. A packaged app opens on Windows and Linux and reports the actual connection state.
2. Contract variants render without provider-kind branches; unsupported contracts refuse. Local circuit drafts validate and export without estate writes.
3. The real connected Explorer reads an estate scenario and follows a fresh owning run with nested descendants. The console's looks and levels preserve invocation identity and replay position.
4. Required failures remain visible: authentication, missing scene/graph, incomplete outcome, unavailable semantic writes and admission from local drafts.
5. The user observes a fresh live run locally in the desktop. Automated fixtures, retained runs and screenshots do not establish this acceptance.

Windows per-user NSIS and Ubuntu `.deb` install/uninstall/reinstall checks passed, as did launching the actual AppImage through FUSE. Both installed apps passed the desktop checks with sandboxing enabled. The packages remain unsigned development artifacts; fresh identity sign-in, wider OS qualification and automatic updates remain outstanding. See `docs/desktop-ide-milestone.md` in the repository for decisions and actual verification evidence.

Native Mac DMG build/qualification and Developer ID signing support are described
in [macOS packages](../docs/desktop-macos.md). Electron 44 requires macOS 13 or
later. Each architecture has its own build and qualification evidence; a configured
target alone does not establish a working or publicly available download.
