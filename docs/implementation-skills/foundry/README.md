# SideFX Foundry

Read the [contract-driven workflow](../contract-driven/README.md) and the [product contract](../../sla/product-contract.md).
Both clients use /circuit/estate-foundry and the same navigation, agent dock and splitters.
The place lives in live-circuit/circuit/estate-foundry. The [record](../../foundry/README.md) distinguishes inspection from delivery.

Every tool this work needs is a [deterministic SEJ project in Project code](../../sla/product-contract.md#every-tool-is-an-sej-project-in-project-code).
A script may only check.

## Feature

As an engineer I can account for a GitHub owner’s repositories, open a commit, work on it
and inspect the transformation of a selection before deciding on replacement.

* Given a GitHub user or organization, List repositories requests public repositories by default.
  Each page of `list-public-source-repositories` calls `http-exchange-public` with the validated owner
  and page number. No credential or reference is needed. Continue through full pages on that press alone.
  Show all unique public repositories in language lanes and identify the scope. A failed page, wrong owner,
  private entry, repeated name or empty listing cannot establish success. Keep the request available to retry.
  A granted listing is a separate explicit choice. Never silently turn a failed granted listing into a public one.
* Pressing either list button immediately reveals Live circuit inside Estate. Identify the request while
  checking publication and waiting for admission. As soon as a run is admitted, link to that exact run
  in Explorer and Run analysis. Draw its operations and nested calls as their evidence arrives, using
  Maintenance's shared run drawing and the same event stream that follows the request. Keep the current
  page distinct from earlier pages. Missing evidence stays visibly unavailable. Retain access to the
  run after success or failure. Opening an observer or changing views never submits the listing again.
* Given a vault reference and a read grant, Estate lists only the repositories the grant covers. Each file
  belongs to its first matching accounting rule. Repository binds each entry by reference. The reference is
  `vault:github-<organization>`, the form Security seals. A read without a commit takes the head the source answers.
* A public listing keeps that scope when Read repository is pressed. Resolve the selected commit or HEAD
  to a full SHA through `read-public-source-repository`. Read the complete tree at that SHA and reject
  truncated, empty or mismatched results. Open each listed file through `read-public-source-file` at the
  same SHA. Neither request carries a credential. Never retry a public read with a grant or vice versa.
  Read repository and Work in it reveal the inventory run just as List reveals the list run. Preserve
  both links. Work opens the pinned snapshot read-only until a working copy is available. A file picked
  in Repository opens Inspect, and Work and Inspect share the snapshot's tabs and verified text.
  Reload a public snapshot from its retained run identifiers. Check completed state, capability, namespace
  and request digest for each page and inventory. A missing, stale or substituted output must fail visibly.
  Keep file text and credentials out of the address. Reload admits no new run and creates no working copy.
* Check every scene from its real starting state through its declared end. A scene needs the operations
  that produce its starting evidence as well as those used by its own controls. In particular Resume
  requires a working copy, revision history, environment, build and launch. Opening the shell alone
  cannot establish readiness. Report missing operations and unexercised steps separately from results.
* A file pressed in the explorer opens in Inspect's editor as itself, in its own tab. Its text comes from
  `read-source-file`, a published read at the commit the listing was read at, and is taken only when its digest
  holds. A file without text says why: listed only, reading, not published, or failed with Read again. It never
  shows another file's lines. A tab press selects its file in the explorer and the sidebar. Long files draw a page
  at a time. Every code file is in colour, in the profile of the app's languages (`agent/data/languages.json`) that
  lists its extension; the editor paints only the lines it draws, so no file is drawn plain for its size.
  `editor.test.mjs` drives these presses from the bundle and the explorer's document.
* Opening Work reads the snapshot. Only a requested change or task creates a working copy, once, at that commit.
  Keep the command, folder, toolchain, lock, environment and revision with the result. Only a successful build
  for that revision can supply a launch. Changes invalidate it. A new launch uses an isolated consumer.
* Inspect links the source lines, named circuit and SEJ in both directions. Keep model decisions by line.
  Each form carries the rule revision or its plain or inferred origin. Modules are written again from the
  same lines at each boundary revision. Keep each decision and the ties that decided it.
* Verify compares the same cases on independent implementations. Check outcome, effects and retained writes,
  or return, ordered changes and resulting attributes. An unanswered call remains unverified. A difference
  changes the rule and requires a fresh writing. Confirm every outcome and child. Missing evidence, a stale
  digest or a refused invocation cannot establish success.
* Only the person may authorize replacement after proof. Preserve the method head, pin the composition
  and each module by digest, and rerun the original tests. Verify the same pins, decisions and evidence
  after reload. Opening, moving, selecting and inspecting admit nothing.

## Implementation

Foundry is an IDE, so it holds the same experience contracts as Project code (owner, 2026-12-23: the engineer has the
exact same experience in every IDE of the application). Build, Arrange, Edit and the editor's scenarios are drawn by the
same shared modules and data: every window laid out by `sej/js/windows.js` from a windows document naming Foundry's windows,
Build through `agent/js/build.js`, Edit through `agent/js/language.js` with the language profiles and `sej/js/expression.js`,
the editor's scenarios replayed by `scenes.test.mjs`. None of them is Foundry's own.
Until its page takes them, its panes are laid out by its own page, which is the work the
[coding agent skill](../coding-agent/README.md#build-and-arrange-adopted-december-23-2026) records as owed.

The shell owns navigation. Use the shared explorer and workspace contracts, circuit layout, provider wires,
SEJ reveals and splitter. Keep camera framing until the person moves it, then respect the camera until Fit.
Every measure and evidence block must name its inputs. Keep credentials in the vault and redact classified
values before inference. Use the [consumer needs](../../request-foundry-backends-2026-12-16.md) to track published evidence.
The catalogue owns authoring. The pure Java, TypeScript and writer modules exercise the mapping in offline checks.
Ask whether a command is published from the selected catalogue's list (`/workspace/host-catalog/index`), never from
the active read, which carries every declaration. `tools/foundry/open.mjs` times Estate's List press on staging.
Do not ship source snapshots or permit the browser to substitute recorded tasks for real work.

## Checking the live scenes

In the signed-in staging app, open [Foundry's use cases](https://sidefx-web-staging.azurewebsites.net/circuit/api-catalogue?consumer=foundry).
Wait for the selected generation before counting requirements. Open each case and check its steps
against the actual controls in Foundry. Record the last successful step and the first unavailable
one. A catalogue entry establishes availability of a command only. Verify a foundation against the
observations for the selected revision and each end state against the actual result.

After an authorized public listing and inventory, copy the Work link. With the installed CLI
[signed in](../../sla/product-contract.md#calling-a-capability-needs-no-endpoint), the following
read-only check reports the missing commands by scene,
the foundations needing separate evidence and the verified snapshot counts. The last argument
selects a path in the inventory. Omit it to check only the listing and inventory, or omit both
arguments to check the selected catalogue alone.

```powershell
node --import ./tools/frontend-kernel/register.mjs tools/foundry/check-live.mjs $workLink 'src/index.ts'
```

Compare the commit, paths and file bytes independently with the public repository. Change
tabs in Work and Inspect and reload the link in the browser. Confirm the same inventory run
is still selected. Use Run analysis for a failed request and retain its ID alongside any
later successful run. A successful public read says nothing about a vault grant.
