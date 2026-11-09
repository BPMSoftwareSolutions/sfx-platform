# Call-chain inspection delivery defect

Status: dated verification record, 2026-11-09; subordinate to `docs/sla/`.

The owner received `CALL_CHAIN_INDEX_INCOMPLETE_REPAIR_EVIDENCE_INGESTION`
from the delivered one-parameter procedure. The identity reader was installed,
but none of the six retained chunks for run
`036ff7e4-b3f0-0745-6d72-3e992b40c243` had index receipts. The local qualification
had explicitly populated a fixture before inspecting it; it did not establish
live ingestion or migrate historical data. Treating it as delivery proof was wrong.

## Recovered and proved

The maintained backfill indexed those six original chunks and 14 invocations.
The original trace bytes and completed run were preserved. Staging verification
run `c94015f2-768f-2789-f53a-ed684e80c3b9` executed the installed SQL reader and
returned all 14 rows and seven columns. Every retained source digest matched.
The [result](live-historical-run.json) compares all columns with the original
historical projection, normalizing UTC timestamp representation. A subsequent
scoped backfill completed with zero additional rows, demonstrating resumability.

## Earlier automatic-ingestion failure (resolved)

The first binding script declared a PORT but omitted the normalized operation
reference. Its `from: root` input transfer was also assumed rather than demonstrated.
The maintained scripts now carry the encoder's actual event text in `nativeEvents`
and use the existing port-configuration writer, which updates operation references.
The capability document reconciliation remains a separate installation unit.

These admitted changes have committed receipts:

- [Encoder declaration](encoder-change.json), run `8045ed49-66c8-3a9a-f661-83cf347e8142`.
- [Port configuration and operation reference](port-change.json), run `bd736953-77b9-b845-9ce8-0d209cfed32d`.
- [Capability promise](meaning-change.json), run `accc28f5-abf9-565b-aa7d-1ea4ed4a20e4`.

Readback run `a9439e4d-8d69-2cc0-5dfc-29d0c3bd6fcb` found operation port version
21627 with both `nativeEvents` and the indexing procedure in its definition.
Nevertheless, direct append replay `2969d2e0-eb5a-2056-33e3-730869ea0061`
still returned the old encoder and append-preparation output digests:

| Output | Digest | Bytes |
| --- | --- | ---: |
| encode | `5302b23b046039ef94f2fb62e29f6255fe619be9a7ec154e1d839b34496c7152` | 4530 |
| append-prepare | `f101ca24f39baffdf9bd1a0fa3e1b1a8d4ef973df074c6ac5f8cdcb3b1ac10fb` | 5940 |

Those were identical to the pre-amendment replay. Fresh runs had retained chunks
without index receipts. The later investigation established two packaged pins:
the API bundle shadowed the capability document, and the kernel image's v1
encoder did not consume the revised dependency program.

Direct writer calls through the SQL reader also produced lock or result-shape
failures. The successful declaration receipts above came through
`apply-declared-change`, the existing admitted writer. SQL-reader errors must
not be treated as proof that preceding writes were absent; readback was necessary.

## Deployed correction and live proof

The existing `model-declare-provider-identity` writer reconciled the provider
catalogue and normalized bindings ([receipt](provider-change.json)). The admitted
`capability-authoring` writer reconciled the canonical document and interface
([receipt](document-change.json)), then bound the deployed v2 encoder
([receipt](encoder-binding-change.json)).

The API packaging repair removes the stale bundled capability and carries
`nativeEvents` through the existing v2 encoding program. The estate's existing
SQL invocation appends the original compressed bytes and indexes calls from
those original events. No extra capability invocation or model call was added.

Staging image history, preserving every prior image's other work:

| Contribution | Image SHA-256 | ACR build |
| --- | --- | --- |
| Previously deployed base | `0f0cb1b4da32d95d258df8a5d7e7568fc80b3abb84acf88663e8a34936800110` | retained base |
| Remove shadowing trace capability | `fc9c16a4cc5de2b1733574a30e18d7a22fdb1ea682348e1fc2518206be06ad5d` | `cabx` |
| Carry events in the deployed v2 encoder | `2567c3d684551fce0b3ae41fdf8332a4451779dbdfe5981fd0bcf4db606d0e0b` | `caby` |

Fresh run `4d33ac6b-9338-3ff8-ba72-bd42dffda673` executed the v2 encoder.
Its encoder output digest is `839c9a5469d15151461e952152d1a2083498f42323b2d37a1b836d485e4b4e23`
(36,503 bytes), and append-preparation digest is
`3de8efa19aea65ceaa147520078f4546af2b37f7722ddae4c3b8141ebdddc913`
(38,172 bytes). The read-only verifier subsequently compared its one invocation
with independently decoded original bytes, without backfilling that run.

The public reader had a separate query-plan defect: joining the legacy source's
`SQL_Latin1_General_CP1_CI_AS` run key using a binary collation forced conversion
on the source column. During migration that read timed out. The maintained reader
now converts the small derived key to the source collation, preserving source
index seeks, and resolves the caller's run ID to its retained spelling.

[Live verification](live-new-and-historical.json) passes for that fresh run and
the original MSFT run (all 14 rows and seven columns). A retained failed SQL run
with no nested invocations also [passes](live-failed-run.json), returning zero
rows from a present index rather than disguising a missing index as empty.

## Remaining historical coverage

Complete the historical backfill and measure its coverage; approximately 341,000 raw chunks
were present, so the first 16-chunk batch design was unsuitable. The maintained
backfill now uses bounded source pages and preserves completed indexes.

Automatic indexing and the named historical run are proved. Complete historical
coverage remains a separate obligation. Do not replace a missing index with an
empty result or require users to prepare each run.
