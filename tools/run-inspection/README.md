# Inspect a call chain with one run ID

Status: maintained operator guide, subordinate to `docs/sla/`. The public SQL
contract has **one parameter** and **one result set**:

**Delivery status:** automatic indexing is working on staging. The read-only live
verifier passes for a [fresh nested run and the original 14-row historical run](qualification/live-new-and-historical.json),
and a [failed run with no nested calls](qualification/live-failed-run.json).
Historical migration remains in progress; its checkpoints preserve completed indexes.
See the [incident, deployment and coverage evidence](qualification/ingestion-incident.md).

```sql
EXEC evidence.inspect_run_call_chain
    @run_id = '036ff7e4-b3f0-0745-6d72-3e992b40c243';
```

It returns exactly these columns, ordered by cursor:

```text
source_snapshot_matches  cursor_id  event_at  capability_id
position  enclosing_ov3_stage  root_execution_id
```

There is no per-run preparation command, view selector, focus parameter, embedded
run snapshot, model invocation or regenerated query. Parent execution IDs establish
the enclosing stage. Repeated calls remain separate. For the supplied MSFT run,
the procedure reproduces all 14 rows, including `BEFORE_EV2`, `EV2_START` and
`AFTER_EV2_START`. EV2 is a historical display alias only; discovery is generic.
Other business dispatches use `BEFORE_DISPATCH`, `DISPATCH_START` and
`AFTER_DISPATCH_START`. A run without an observed `act` stage has NULL position;
its actual calls still appear. The legacy column name `enclosing_ov3_stage` is
retained for compatibility, including when inspecting another enclosing capability.

## One-time infrastructure installation

1. In **sfx-identity**, execute [01-install-identity.sql](01-install-identity.sql).
   This completes the identity contribution: derived call rows, chunk provenance,
   an internal ingestion procedure and the one-parameter reader. Original trace
   bytes, completed runs and prior rows are preserved.
2. After that unit completes, in **sidefx**, execute
   [02-bind-trace-projection.sql](02-bind-trace-projection.sql).
   This changes the encoder's declared result to retain `nativeEvents` and the
   trace-append declaration to index calls in the **same existing SQL invocation**.
   It adds no capability invocation, model call, API implementation or kernel code.
3. In **sidefx**, execute [03-activate-trace-projection.sql](03-activate-trace-projection.sql)
   to reconcile the retained capability document, executable operation binding and v2 encoder.
4. Complete the **API packaging handoff** described below. SQL declarations alone
   cannot replace a capability or provider pinned into the deployed image.
5. The delivery operator runs [backfill.mjs](backfill.mjs) once after installation
   to index retained historical chunks. This is infrastructure migration, not a
   step the person inspecting a run must perform. It uses the installed authenticated
   API client, the native Brotli codec and the installed identity procedure.

The migration fixes a cutoff, works in bounded batches, checks the retained source
bytes and resumes by skipping completed chunk indexes. It preserves original data.
New runs use automatic projection through the existing trace append workflow.
After installation and historical backfill, routine inspection is only the SQL
call above. The identity objects, estate declaration and staging image repair are
installed. Historical migration is a delivery obligation, never a per-run preparation
step for the person inspecting a run.

### API packaging handoff

The deployed API's pinned bundle shadowed `append-api-run-trace`, and the kernel
image's v1 encoder used its packaged program. Updating the corresponding estate
rows did not update those executions. The repair in `sfx-api`:

- Removes the bundled `append-api-run-trace` document and repins the manifest, so
  the existing resolver reads the estate declaration. The source document is also
  removed, preventing directory-based release generation from reintroducing it.
- Carries `nativeEvents` in the deployed `sfx-api-run-trace-encode.v2` provider result.
  The estate selects `sfx-api-run-trace-encode-port.v2` and projects those events in
  the original SQL append call.

Maintained API files: `tools/unbundle-estate-capability.py`,
`tools/project-trace-encoder.py`, and `deploy/estate-trace-projection.Dockerfile`.
The image is a forward layer over the exact previously deployed image; it preserves
all other deployed content and changes no kernel implementation. This is an API
implementation contribution and must not be reported as an estate-only change or
excluded from the change-independence allowance.

SQL retains native chunks as Brotli bytes, so a pure `OPENJSON` query over the
original binary column cannot supply the requested rows. Persisting this small
mechanical projection during the existing evidence write resolves that storage
mismatch instead of handing per-run decoding work to the caller. No new runtime
validation is inserted into the objective loop.

## Evidence and semantics

The derived tables belong to the identity database. They store only invocation
identity, parent/cell identity, time and source-chunk linkage. HTTP headers, prompts,
model responses and business arguments are not copied into this index. The estate
owns the declaration that calls the existing identity write boundary. No consumer
or runtime kernel implementation changes are required. The one-time API packaging
contribution above is required and is recorded explicitly.

`source_snapshot_matches = 1` means every current source chunk has a matching
index receipt and its encoded bytes match its retained digest. It is not an SLO
attainment claim. Missing indexing is an explicit ingestion defect; the reader
cannot present it as an empty call chain. No trace is an explicit missing-source
error. A genuinely indexed run with no nested invocations returns zero rows.
These errors belong to inspection and do not reject the original objective.

The importer performs deterministic projection from retained native events.
The revised encoder declaration carries those events explicitly in `nativeEvents`;
the first version incorrectly assumed the transformation's `root` was that input.
The existing append input remains authoritative for its compressed bytes.
The historical backfill independently decodes retained chunks. SQL itself does not
claim to implement Brotli. Existing caller SQL permissions apply; no public grants
or new credentials are introduced.

## Maintenance

```powershell
node tools/run-inspection/build.mjs
node --test tools/run-inspection/contract.test.mjs
node tools/run-inspection/prepare-tests.mjs C:/temp/inspection-fixture.sql
```

The generated test SQL is restricted to the isolated `SfxRunInspectionFixture`
database. An optional native chunk export exercises the exact historical data.
[qualification.json](qualification.json) records the actual local SQL execution,
exact seven-column/14-row comparison and live verification receipts.

[04-inspect-trace-binding.sql](04-inspect-trace-binding.sql) reads selected estate
definitions and the normalized executable port references together. Use it to
establish the revision actually selected before changing another declaration.

The reusable live verifier reads the installed procedure and original compressed
chunks, independently reconstructs their call chain, and compares all seven columns:

```powershell
node tools/run-inspection/verify-live.mjs --run-id <fresh-run-id> --run-id <historical-run-id> --out artifacts/run-inspection/live-verification.json
```

It does not populate missing indexes. A successful fresh-run verification therefore
cannot be manufactured by the verifier backfilling the same run first. It also
accepts runs with zero nested invocations, for which the correct call chain is empty.

For incident recovery, the operator can scope the maintained migration with
`node tools/run-inspection/backfill.mjs --run-id <id>`. That is a repair tool,
not a prerequisite added to the public inspection interface. Migration pages use
source cursor ordering, byte bounds and retained checkpoints. A migration can be
split into disjoint ranges with `--lower` and `--upper`; each range has its own
`--checkpoint` file. Repeating a partially completed page skips already indexed
chunks. The API's existing authenticated client is used directly, with no database
client or connection string. The bytes are decoded locally only for this historical
infrastructure migration; new traces are indexed automatically online.

After the fixed historical cohort completes, a final `--missing-only` pass with
a new checkpoint picks up retained chunks between that cohort's cutoff and the
automatic-ingestion deployment. It selects missing source receipts before loading
their compressed bytes; it does not download or decode completed history again.
The coverage query below establishes completion independently of importer counters.

[05-read-coverage.sql](05-read-coverage.sql) independently counts source chunks and
matching index receipts at a retained cutoff. A migration is complete only when
that cohort has zero missing or incomplete chunks. Run the read-only live verifier
again on actual historical runs after migration; a source-row count alone is not
an independent comparison of the returned call chain.

The original forensic SQL remains unchanged at
[03-call-chain.snapshot.sql](../../docs/sla/agent-loop-verifications/2026-11-09-msft-latency/sql-inspection/03-call-chain.snapshot.sql).
Its old filename now contains only the one-parameter invocation.
