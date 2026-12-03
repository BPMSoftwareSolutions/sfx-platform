# Hosted execution in desktop Estate

> **Historical — Estate workspace retired (2026-12-03).** The separate Estate workspace at
> `/circuit/estate` and its flight screens were removed. Explorer's [capability console](implementation-skills/capability-maintenance/README.md),
> whose estate look draws a run and every nested execution, is the only estate observability
> surface ([product contract](sla/product-contract.md#invariants-enforcement-and-evidence)).
> Retained as a design record, not current behavior.

This is the persistence path. Live Estate subscribes directly to the remote
event feed and does not wait for this writer or invoke its database readers.
See the [monitoring architecture](desktop-estate-monitoring.md).

Retained inspection consumes the five declared Estate readers using the signed-in user's
session. Online and desktop Observe requests share the hosted Run API, so capture
belongs at that admission boundary. Updating desktop rendering alone cannot make
an online execution appear in the reader's activity store.

The candidate SDA pin is `d00371694886b44e463f0d7d46500c30e193baed`, accepted by
[SDA's native conformance run](https://github.com/BPMSoftwareSolutions/scenario-driven-architecture/actions/runs/38813663882).
Its API package includes the declared fact-kind mapping and envelope authority.
Platform gates verify packaging and integration; they do not replace SDA conformance.

`estate-fact-capture.mjs` follows each authenticated, hosted admission independently
of the browser connection. It transports producer-declared admissions, outcomes,
correlations, interactions and gaps through the installed `execution-fact-ingestion`
change kind. It does not write SQL or alter capability meaning. The root-only
process admission is bound to that run's admitted capability request. Nested
capability identity and parent/call-site identity come directly from the producer.
The host admission without a root is not inserted as a second execution instance.

Pending facts and source cursors are journaled on the persistent `/home` mount.
No input, output or credential enters that journal. A transport retry reuses the
same bytes and idempotency key; the installed writer deduplicates immutable event
identities. The journal advances past a write only after the declared change
reports `COMMITTED` and the ingestion receipt confirms no withheld conflicts.
Restart resumes pending writes. Loss of an upstream retained interval holds the
cursor with an explicit diagnostic rather than silently skipping evidence.

Coverage remains partial. This source covers user runs admitted through the
platform, excludes its five Estate collection readers, and does not recursively
capture its own internal ingestion invocations. Other direct kernel/API ingress
is outside this source. Full testimony remains in the existing replay store;
Estate receives the facts needed for invocation membership and provenance.
Unresolved schema or identity gaps hold delivery and remain in the journal.

The accepted SDA revision adds `execution-outcome-returned.v1` for root and nested
instances. Only that producer-declared return closes its instance. Process
completion, exit zero and an idle stream do not become return facts. An instance
without a captured return remains outcome-unconfirmed in Running and Invoked.

Live Estate subscribes to the remote event feed independently of this persistence
path. Retained inspection explicitly reads historical activity; it is not a live
polling fallback. See the [monitoring architecture](desktop-estate-monitoring.md).
The Estate objective form uses the same fixed `request-capability-from-objective-v3`
admission as Explorer. Explicit Run switches to live Running, retains the draft,
and exposes the execution circuit only once that exact run appears in Estate.
Inspection and refresh never submit the objective.

Verification includes `verify-estate-capture.mjs` for exact identity, absent
outcomes, immutable retries, restart recovery and rejected writer receipts;
host/desktop reader tests for authorization and projection; and a mandatory
release browser check against the newly admitted online run. That check requires
an Estate instance while the run is executing, the exact parent and nested child,
a reported parent edge, and no duplicate instances. It saves screenshots and
`estate-fresh-run.json`. Stored acceptance fixtures cannot satisfy that gate.
An additional required case submits exactly `What's MSFT price today?` from the
Estate form. It requires `resolve-equity-market-price-evidence-v2` as the retained
nested admission, joins its invoking mechanic to the declared
`ScenarioKernel.NodePlatform` binding, and captures the nested circuit and provider
inspector inside Estate. The same harness runs against the native desktop frame.
This proves the invocation and provider binding; the retained transport does not
claim to contain a network-level MCP trace.

After signing in with the desktop/CLI user session, run
`node desktop/test/estate-objective-live.mjs --live` for this real acceptance.
It submits one objective and writes the run identity, assertions and screenshots
under `desktop/.test-output/estate-live`. Set `SFX_DESKTOP_EXECUTABLE` to test a
packaged executable and `SFX_ESTATE_EVIDENCE_DIR` to retain evidence elsewhere.
The older `estate-live.mjs` remains a read-only reader diagnostic.
