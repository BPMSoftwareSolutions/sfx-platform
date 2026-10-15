# Estate Execution Topology in the desktop

The desktop now exposes **Estate** in its workspace rail and action search. It hosts
the same seven views as `/circuit/estate`: topology, capability activity, execution,
provenance, sessions, coverage and intervals. The source implementation begins at
platform commit `6070c67`; the desktop integration is an uncommitted follow-up.

Open this checkout with `sfx start --source`, sign in, and select **Estate**. Its
first read requires a remotely verified session. If the connected workspace has
no configured estate projection, the view reports the service's refusal without
inventing counts. The standalone browser fixture preview is separate from the
desktop's real connection; pointing at that preview does not configure an owner.

## Desktop behavior

- Estate mounts on first opening and stays mounted across workspace tabs. Explorer
  links switch to its existing tab; the original Explorer and project circuit frames
  retain their own run and selection.
- Execution, cell, source, interval, selected instant and Linear/Combined presentation
  use the shared URL state and canonical nested circuit renderer.
- Session locking unloads both Estate and Explorer. The same verified account can
  reopen their captured URLs. Changing account/workspace or signing out clears the
  previous selections and snapshots. Browser login redirects use the native form.
- A disconnected estate read retains only its last authorized capture and cutoff.
  Resource denial clears private evidence. Service refusal does not automatically
  reload frames or retry a run; **Refresh Estate** is an explicit read retry.
- Existing sandbox, context isolation, loopback cookie and main-process credentials
  apply unchanged. Inspection submits no capability invocation or estate mutation.

## Read and ownership map

| Desktop action | Binding | Owner / remaining qualification |
| --- | --- | --- |
| Open and authorize Estate | Native verified session; GET `/api/circuit/v1/session` and `/estate-execution/scopes` under the same API prefix | Existing identity lifecycle; estate scope reader still requires owner implementation |
| Topology, instances, provenance, sessions, coverage, intervals | GET `/api/circuit/v1/estate-execution/snapshot` with selected estate, interval and resume cursor | Proposed shared projection contract; sfx-embody readers and sfx-dal / SFX.Semantics projection |
| Selected execution/cell/provider/receipt | Existing scenario, run-event, captured graph and provider-inspection reads | Current platform transport and renderer; resource-owner authorization and evidence availability |
| Switch desktop tabs or reauthenticate | Local mounted frames and captured URL state | Desktop host; no semantic write |
| Invoke from Estate | No action enabled | Separate resource-specific invocation eligibility remains pending |

The [shared projection contract](estate-execution-topology-handoff/projection-contract.md)
and [requirement map](estate-execution-topology-handoff/frontend-requirements.md) remain
the service handoff. No installed capability ref, schema, SDA behavior or hosted
`ui-page-landing` activation is introduced by this desktop work.

## Verification

`sfx desktop verify` includes `desktop/test/estate.mjs`: packaged routes/assets,
verified-session gate, native credential custody, cursor fidelity, owner refusal
statuses and write rejection. `sfx desktop verify --desktop` includes
`desktop/test/estate-desktop.mjs`, which opens real sandboxed Electron with explicit
synthetic identity and read fixtures. It checks all seven views, canonical nested
evidence, tab/selection retention, authentication changes, unavailable services,
minimum window layout and zero inspection writes. The source and native-package
qualification paths both run it; Windows/Linux/macOS installer checks include it.

Shared Estate model checks and existing desktop CLI, transport, Projects, drafts and
sign-in regressions remain applicable. Package preparation records the hashes of
the five shared Estate assets in `vendor/custody.json`. Local screenshots and test
receipts are under `desktop/.test-output/estate/`; the local Windows package is
`desktop/dist/estate-preview/win-unpacked/SideFX.exe` and is not a published release.

See [the desktop qualification receipt](desktop-estate-qualification.json) for the
actual checks run and source hashes. Synthetic qualification does not establish
live owner integration, other operating systems, a published update, PM/skill
registration, or Sidney's observation of a fresh live estate flow. These remain
pending. This work does not replace the installed application or deploy staging.
