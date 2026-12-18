# SideFX desktop: first runnable milestone

This records the 0.1.0 foundation and its original acceptance. The subsequent 0.2.0 Projects workspace, existing writer integration and current qualification are documented in [Desktop Project Management](desktop-project-management.md). The original 32-screen count and provider/circuit write limitations below describe that first milestone.

Implemented October 13, 2026, from platform baseline `ed0bf2425ce7f23e58bdc7bc48ea0ec0f2c26412`. Desktop source is under [`desktop/`](../desktop/README.md), with the initial implementation recorded in `d7b0b44`. Existing staging runtime and gate files are unchanged. The pre-existing nested-release diagnostic was preserved without editing.

## Foundation and implementation sequence

Electron 44.7.0 is the foundation, with electron-builder 26.15.3 and Playwright 1.64.0 isolated in `desktop/package.json` and a pinned pnpm lockfile. The research's Electron recommendation fits the existing ES modules, Node transport and need for identical dense circuit rendering on Windows and Linux. Tauri would add a Rust toolchain, Node sidecar packaging and separate WebView2/WebKitGTK qualification. Rust was absent locally. No comparative memory or startup benchmark is claimed.

The seven existing study decks and their supporting screen images were inspected, including the 40-slide read/write service deck. Their navy/cyan workspace, activity rail, contract-defined configuration, contextual change review and canonical circuit grammar informed the implementation. The original supplied SFX artwork is packaged unchanged, with a converted icon. No design decks were recreated.

Implementation order:

1. Sandboxed native window and same-origin loopback host; reuse the supported identity/session lifecycle.
2. Mount the existing Explorer and preserve it across desktop tabs. Reuse live observation, nested execution and replay without another orchestration engine.
3. Implement generic provider-contract draft projection, local change review and circuit/fixture scaffolding. Keep all estate writes unavailable without an eligible service.
4. Map all 153 interactions across the 32-screen catalog, then build Windows/Linux packages separately from staging.
5. Verify a real connected scenario and have the user observe fresh parent/child execution in the desktop.

Primary platform references: [Electron security](https://www.electronjs.org/docs/latest/tutorial/security), [Electron process model](https://www.electronjs.org/docs/latest/tutorial/process-model), [Tauri prerequisites](https://v2.tauri.app/start/prerequisites/), and [electron-builder Linux packaging](https://www.electron.build/linux).

## Working behavior

The desktop owns its window, narrow native dialogs, endpoint selection, OS-backed session storage and transport. It loads the existing checked-out/packaged `live-circuit/circuit` modules. A temporary loopback listener requires an unpredictable HttpOnly session cookie and checks the exact Host and cross-site context. Run requires same-origin JSON. Upstream HTTP errors and event streams pass through unchanged; admission is never automatically retried. Session tokens and database credentials are never exposed to renderer JavaScript. No database or SDA kernel is bundled.

The renderer uses context isolation, sandboxing and disabled Node integration. External navigation, popups, downloads and permission requests are denied. Only the top-level packaged document gets the fixed native bridge; native calls check sender/frame identity. The same-origin Explorer frame is trusted packaged application code. This is not an isolation design for future arbitrary executable UI providers: such providers need a separate origin/native boundary and verified loading before activation. Current region data retains the existing declarative validation and digest checks. The stopped hosted UI-provider endpoint returned HTTP 403 during this work and was not reactivated.

The connected Explorer retains Linear and Combined defaults. Its canvas, invocation selection, run, child roots and replay clock stay in the mounted frame when switching desktop tabs. The existing Separate view exposes invocation identity and child controls. Missing scenes, graph captures and outcomes remain explicit. Provider presence alone never supplies execution evidence.

Windows uses the installed `sfx-api` user-session/DPAPI store. The native form calls the existing `/auth/v1/login` through the existing `authenticate` lifecycle. Linux supplies an Electron safeStorage adapter to that same lifecycle and refuses unavailable encryption or `basic_text`. Existing-session access was verified on Windows. Fresh password login, logout/expiry behavior in the desktop and Linux credential storage still require end-to-end qualification; the milestone does not claim those tests passed.

## Semantic service boundary and authoring

[`service-map.mjs`](../live-circuit/circuit/places/service-map.mjs) combines implementation status with each requirement from [`desktop-ide-api-catalog.json`](desktop-ide-api-catalog.json). The Services screen shows every requirement's endpoint, native operation, semantic operation and local-action references. Tests enforce the complete 32-screen/153-interaction coverage.

The proposed `/api/ide/v1` API is a desktop-facing facade over the semantic owner's proposed `/semantic/v1` services from [`semantic-agent-ide-api-inventory.json`](semantic-agent-ide-api-inventory.json). Neither namespace is implemented or advertised as deployed. Existing circuit/session APIs remain named as their actual current routes. The C# semantic library in `sfx-dal` and its immutable read contracts remain the source; no replacement projection or database access is introduced here.

Provider UI uses one generic field projector. `provider-configuration-contract` version 1 is an explicitly local proposed profile, not an admitted contract. Model, API, database, catalog and UI Region examples are data. An imported novel provider kind works without a code branch. Unsupported widgets and secret-value fields refuse explicitly. The generic model example supports drafting an instruction segment and a model reference, comparing changed fields and exporting the draft. This is not operation-specific live semantic instruction editing or model switching.

Circuit drafts record Input → Event → Outcome and ordered operations with provider references. Scaffolding creates one synthetic fixture placeholder per operation. Users can edit JSON responses/expected outcomes and export through a native file dialog. These documents are local, unadmitted planning material. They are not a second executable semantic model, and there is no simulation runner.

Apply stays unavailable until the owner provides an immutable authoritative basis, typed intent, semantic diff, validation, eligible writer, concurrency check, receipt and verified readback. A local draft digest is labeled as local bytes, never an estate revision. No `SaveChanges` authority, generic procedure dispatch or estate write route exists.

Remaining service-backed workflows include hosted semantic capture, operation-specific instruction projection/editing, actual model options/version switching, reference resolution, provider registration/binding, guarded authoring, revision comparison, simulation, saved semantic workspace import, runtime supervision and updates. Expanded invocation prompts, response exchanges, token counts and vendor model version remain unavailable when absent from existing evidence. Existing operation/provider timing observations remain visible. Microphone permission is denied by the current desktop policy; voice and summary audio are not qualified.

## Actual verification

| Platform / check | Result |
| --- | --- |
| Windows source desktop | Pass: actual Electron window, sandbox/context isolation, provider validation/diff, circuit/fixture scaffolding, all 32 service screens |
| Windows packaged executable | Pass: same smoke test against `dist/win-unpacked/SideFX.exe`, including final SFX branding build, native novel-contract import and actual provider/circuit draft file exports through test-selected dialogs |
| Windows installer | Pass: NSIS silent per-user install, installed-app GUI verification, uninstall cleanup, reinstall and repeated installed-app verification. Desktop/Start-menu shortcuts and uninstall registration verified. Unsigned |
| Linux source/transport checks | Pass on Ubuntu 22.04.3 under WSL2: contract openness/negative cases, draft validation, all 153 interactions, proxy authentication/error/SSE/admission/refusal tests |
| Linux packages | Native Ubuntu build produced `.deb` and AppImage, with declared GUI/secret-store dependencies |
| Linux source GUI | Pass on Ubuntu 22.04.3 under WSLg: sandbox/context isolation, provider validation/diff, circuit/fixture scaffolding, all 32 service screens, native novel-contract import and actual provider/circuit exports |
| Linux packaged executable | Pass: same complete sandboxed smoke test against `dist/linux-unpacked/sidefx-desktop` from the final package build |
| Linux installation | Pass on Ubuntu 22.04.3 under WSLg: actual `.deb` installation with package-manager dependencies, installed-app GUI verification, removal of executable/command/desktop entry, reinstall and verification through `/usr/bin/sidefx-desktop`. No private library-path override |
| AppImage launcher | Pass: actual FUSE-mounted AppImage launcher and complete desktop checks, including confirmation that the launcher does not pass `--no-sandbox`. Ubuntu `libfuse2` installed for this check |
| Shared nested projection verification | Pass: repeated invocation isolation, child-before-parent return, backward replay and served fixtures |
| CI workflow | Separate Windows/Ubuntu desktop package workflow added; not dispatched during this work |

The test harness explicitly enables the Chromium sandbox. Windows native launch needed a normalized application path without a trailing backslash. A restricted-sandbox attempt of the shared fixture test failed to reach its loopback observer; rerunning with permitted loopback access passed with its original timeout unchanged.

Linux initially exited with SIGTRAP/133. A system-call trace identified a missing dynamically loaded `libX11-xcb.so.1` immediately before the crash. Supplying `libx11-xcb1` locally allowed the unchanged application to pass its full GUI test with sandboxing enabled. The package now explicitly declares that library and `libxcb-randr0`; a basic `ldd` check had missed this dynamically loaded dependency. Initial tests used libraries extracted in the isolated build directory. The subsequent installation tests used dependencies installed by Ubuntu's package manager, with no library-path override or sandbox-policy change.

The installation roundtrips leave SideFX 0.1.0 installed at `%LOCALAPPDATA%\Programs\SideFX` on Windows and `/opt/SideFX` in the existing Ubuntu environment. Windows desktop and Start-menu shortcuts point to `SideFX.exe`; Linux provides the `sidefx-desktop` command and desktop entry. Uninstallation removed the app's executables, registration and launch entries before reinstallation. Existing source-desktop windows were left running. The automated installed-app checks use isolated test profiles; they verify real native file writes with test-selected dialog paths. Interactive installer-page navigation, signing, automatic updates and Linux identity sign-in remain separate qualifications.

A separate check launched the installed Windows executable with the existing user-session store. It reported an available session and loaded 387 actual capability entries from the connected service. That check submitted no new run and closed only its own verification window.

## Real connected execution and user observation

Repository deployment configuration established the exact staging endpoint before authenticated checks. `/healthz`, session and the 386-capability catalog returned HTTP 200. Health reported `composite-ed0bf2425ce7-38308753029-3`. This is observed runtime identity and read recovery, not a claim that this task inspected every release acceptance gate.

The user started run `11d50ca2-f269-45ee-815d-8627d7128d59` in the desktop. Explorer observed a parent return with exit 0, 1,199 cell / 1,189 edge observations, and its own `resolve-equity-market-price-evidence-v2` child with 245 cell / 244 edge observations. The user explicitly confirmed: “Yes, I observed both live.” This establishes the requested user observation checkpoint for that run, not merely screenshot/fixture acceptance. Its composer contained an AAPL request when inspected; the run API does not retain its submitted input, so the editable composer is not promoted to historical request authority.

The separately requested objective “Retrieve current MSFT market-price evidence.” was submitted through the visible desktop Run control and admitted as `c56dae92-ffa7-4d01-b4a5-abc7be13e018` at `2026-10-13T15:27:05.699Z`. It ended at `2026-10-13T15:27:40.226Z` with exit 0. The returned output identifies MSFT and child disposition `EQUITY_MARKET_PRICE_EVIDENCE_RESOLVED`. The parent reports `objectiveFulfillment: NOT_ESTABLISHED`, preserved exactly. Provider/operation intervals were captured; exchanges were not. The selected child identity names this owning run and its exact parent/call site, with the circuit's layout explicitly read from current declarations. The user subsequently explored replay; a later evidence snapshot therefore records a replay prefix, not another live execution.

Local screenshots and detailed receipts remain in ignored `desktop/.test-output/`. Installers and their SHA-256 build receipt are in ignored `desktop/dist/`. Desktop source changes are separate from staging releases and change no other owner repository.
