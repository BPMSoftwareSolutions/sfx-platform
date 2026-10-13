# SideFX desktop milestone

Electron hosts the existing dependency-free Explorer, its live nested execution renderer and its authenticated transports. Desktop dependencies and packaging are isolated here. No staging path, SDA behavior, semantic schema or estate declaration changes are required.

## Run and package

Use Node 22.12 or newer and pnpm 11.25 or newer:

```sh
cd desktop
pnpm install --frozen-lockfile
pnpm setup
pnpm verify
pnpm start
pnpm verify:desktop
pnpm dist:windows
# On Linux:
pnpm dist:linux
```

`pnpm setup` explicitly downloads the pinned Electron runtime. Its current package no longer installs a runtime as an implicit lifecycle script. Build scripts for the unused Squirrel installer dependency are disabled. NSIS is the Windows installer.

On Linux, install the GUI libraries listed in `build.deb.depends` in `package.json` before running from source or an AppImage. The `.deb` declares these dependencies for the package manager. This includes `libx11-xcb1` and `libxcb-randr0`, which Chromium loads dynamically and which a basic `ldd` check can miss. Renderer sandboxing stays enabled.

Windows reuses the installed `sfx-api` user session and DPAPI store. Select the service endpoint under Workspace or pass `--endpoint=https://…` to the executable. The fixed desktop login adapter calls the existing identity service. Linux uses the same identity lifecycle with Electron safeStorage and refuses `basic_text` or an unavailable OS secret store. A Linux secret-service session is required for sign-in; it never falls back to a machine credential or plaintext.

The app hosts packaged files on an ephemeral authenticated loopback listener. Its random HttpOnly cookie is scoped to an in-memory Electron session. The renderer has no Node integration, runs in the sandbox with context isolation, and receives only fixed native operations. Tokens stay in the main process. Remote navigation, popups, downloads and permission requests are denied. The proxy preserves upstream errors and streaming events, never retries admission, and forwards only existing circuit reads and Run. No database or local kernel is bundled.

## Available workflows

- Connected Explorer: existing capability/scenario navigation, declarations, live Run, retained evidence and replay. Linear and Combined remain the existing defaults. The frame stays mounted across desktop tabs, preserving run, selection, nested invocation and replay state.
- Provider workspace: generic form projection from a proposed `provider-configuration-contract` local profile. Import an open provider kind; unknown field widgets fail explicitly. Five example contracts are samples, not installed providers. Model instructions and model references can be drafted and compared locally. Secret values are not supported; only references.
- Circuit authoring: local Input → Event → Outcome with ordered execution operations and provider references. Scaffold synthetic fixture placeholders, edit responses/outcomes and export through an explicit file dialog. There is no local orchestration engine or simulation execution.
- Screen/service map: every interaction across the 32 cataloged screens has an implementation status. The proposed `/api/ide/v1` facade would adapt the owner’s `/semantic/v1` services, not implement a second semantic model. Existing `/api/circuit/v1` routes are not relabeled as these proposed routes.

Local drafts are versioned planning documents, not semantic snapshots or estate authority. They cannot be submitted. Enabling a write requires an immutable authoritative basis, typed intent, semantic diff, validation, eligible writer, concurrency evaluation, durable receipt and verified readback. No generic save operation exists. Token usage, vendor version, expanded prompts and response timing remain unavailable wherever the underlying run evidence does not supply them.

## First milestone acceptance

1. A packaged app opens on Windows and Linux and reports the actual connection state.
2. Contract variants render without provider-kind branches; unsupported contracts refuse. Local circuit/fixture drafts validate and export without estate writes.
3. The real connected Explorer reads an estate scenario and follows a fresh owning run with nested descendants. Combined/Separate and Linear/Paged preserve invocation identity and replay position.
4. Required failures remain visible: authentication, missing scene/graph, incomplete outcome, unavailable semantic writes and simulation.
5. The user observes a fresh live run locally in the desktop. Automated fixtures, retained runs and screenshots do not establish this acceptance.

Windows per-user NSIS and Ubuntu `.deb` install/uninstall/reinstall checks passed, as did launching the actual AppImage through FUSE. Both installed apps passed the desktop checks with sandboxing enabled. The packages remain unsigned development artifacts; fresh identity sign-in, wider OS qualification and automatic updates remain outstanding. See `docs/desktop-ide-milestone.md` in the repository for decisions and actual verification evidence.
