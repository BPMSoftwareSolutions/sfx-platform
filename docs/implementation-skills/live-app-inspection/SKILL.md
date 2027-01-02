---
name: sidefx-live-app-inspection
description: Inspect the running SideFX desktop and web app before UI design or implementation, preserve existing behavior and establish before/after evidence for live acceptance.
---

# SideFX live-app inspection

This is repo-owned implementation guidance. It supplements the installed Computer Use
or browser tool instructions. It does not install a tool or register an estate skill.

Every tool this work needs is a [deterministic SEJ project in Project code](../../sla/product-contract.md#every-tool-is-an-sej-project-in-project-code).
A script may only check.

## Establish the actual baseline

Read AGENTS.md, the relevant feature skill and current source. Check the branch, source
revision and dirty paths, preserving concurrent changes. Use
[desktop commands](../../../desktop/README.md) and
[local circuit guidance](../../../tools/live-circuit/README.md) for the supported entry points.

Select the actual running SideFX app by its observed app/window identity. If it is not
running, use the documented launcher for the intended installed or source version.
Identify the endpoint and build in use. Do not assume a running installed app uses the
current checkout or that localhost implies local backend services. The desktop's sign-in
asks for a URL, and the app shows the address it is on. Record what you see. Never change
it to [make a capability work](../../sla/product-contract.md#calling-a-capability-needs-no-endpoint).

Load and navigate the app. Inspect the relevant desktop workspace and web surface.
Old screenshots, source code and design mockups alone do not establish current behavior.
Capture images only as supporting evidence after inspecting the live UI.

Use the available native UI/browser controls according to their current documentation.
Refresh observed state after navigation or user intervention and ground interactions in
that state. If the tool cannot inspect a surface, report the precise access limitation
and continue independent work without claiming that inspection occurred.

## Inspect the relevant behavior

For Estate and flight work, inspect:

- Existing shell, primary rail, secondary navigation, logo, typography and content density.
- Session/endpoint state and resource authorization.
- Estate filters, explicit Default view control, per-chip view selection, pan and zoom.
- Independent roots, observed parent/child edges, run identity and started/finished/duration
  fields with timezone.
- Current live feed, canonical circuit drill-down, retained playback and back navigation.
- Missing, restricted, disconnected and partial evidence states.

Record which behavior was actually observed. Separate live service data from fixtures
and images. Do not infer a capability invocation from navigation, a loaded declaration
or an illuminated mockup. Inspecting a circuit should remain read-only. Run acceptance
invocations only within the user's authorized task scope.

## Extend the existing product

Reuse the shared Estate content, canonical circuit renderer and supported read/write
services. Preserve desktop navigation and the web masthead. Carry selection, execution
identity and time scope through drill-down and back.

Compare the requirement with current behavior and identify the smallest useful extension.
Use the design as guidance for the new flow while preserving working controls.
Report a missing semantic capability to its owner; do not simulate production success.

## Before and after verification

Before editing, retain source/version, endpoint class, relevant behavior, precise gaps,
observed run/evidence references and observation time. Keep credentials out of evidence.

After the change, run appropriate model/browser/release checks and reopen the running
app with the correct build. Inspect interaction, focus/keyboard behavior, narrow layouts,
readable states and existing controls. Record the same evidence categories for comparison.

For estate look work, open a real run and confirm every capability it executed is
drawn, children and grandchildren included, with each call's arrow from its invoking
operation. Then replay the run from the start and confirm the chips appear as the run
admitted them.

Distinguish automated qualification, agent observation and Sidney's live acceptance.
Leave the human observation status pending until it happens. A screenshot or successful
replay does not establish that the user observed the pre-run live workflow.

Return actual changes, source/build identity, evidence references, service readiness and
any remaining acceptance. Do not equate local checks with a deployed release.
