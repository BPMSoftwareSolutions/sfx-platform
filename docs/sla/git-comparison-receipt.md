# Git reconciliation evidence

`tools/reconcile/reconcile.mjs` replaces disposable blob-comparison scripts with a reusable,
read-only collector. This is supporting engineering tooling. It supplies Git facts to the
[change admission contract](change-admission.md); the estate still owns candidate scope,
boundary assessment, authority, acceptance and delivery.

## Collect a receipt

Supply an existing committed snapshot containing the candidate, its explicit base, and the main
revision to compare. The collector never creates a snapshot, stages files, changes branches,
fetches, merges or cleans the working tree. Uncommitted changes are outside its inputs. Obtain
current remote refs separately when needed; `origin/main` means the local tracking ref at collection.

```powershell
node tools/reconcile/reconcile.mjs --repo C:/lab/repos/sfx-platform `
  --base <base-commit> --snapshot <snapshot-ref> --main origin/main `
  --compare ov3=<other-ref> --out <new-receipt.json> --tsv <new-report.tsv>
```

`--base`, `--snapshot` and `--main` are mandatory. `--repo` defaults to the current directory.
Repeat `--compare label=ref` for additional branches; labels must be unique and cannot be `base`,
`snapshot` or `main`. With no `--out`, JSON goes to stdout. Output directories must already exist
and output files must be new. If writing a second output fails, an already-written first output
is retained and the command fails. Exit zero means collection succeeded, including mismatches;
exit one means invalid input, a failed Git read or an output error. No partial read is called absent.

`--all-branches` additionally discovers local heads (`refs/heads/`) and locally available remote-tracking
heads (`refs/remotes/`). It excludes symbolic aliases such as `origin/HEAD`, does not include tags,
and performs no fetch. Snapshot branches are included; there are no hidden name-based exclusions.
Each auto-generated label is `ref-` plus the full ref name's UTF-8 hex encoding; `requested` retains
the full readable ref. Discovery pins the observed object ID, so later ref movement cannot change
the comparison. Identical commit/tree reads are shared. Matching any other branch is not matching
main: main remains its own mandatory input and the only integration target used by `check-change`.
This searches branch heads at the same path, not history or moved-content similarity.

The collector resolves each requested ref once to a commit and tree ID, then reads those immutable
trees. Refs are not an atomic cross-ref snapshot: the recorded IDs, not their names or later values,
are the comparison inputs. It reads trees once per distinct tree ID, not once per file per branch.
Git runs without optional locks, replacement objects or partial-clone lazy fetching. Each read has
a 30-second timeout and a 128 MiB output ceiling; exceeding either fails the collection explicitly.

## Versioned receipt

`sidefx.git-comparison-receipt.v1` contains:

| Field | Meaning |
| --- | --- |
| `collector`, `generatedAt`, `repository.objectFormat` | Collector version, collection timestamp and Git object format (`sha1` or `sha256`). |
| `inputs.base`, `inputs.snapshot`, `inputs.main`, `inputs.comparisons[]` | Explicit names, requested refs, immutable commit IDs and tree IDs. |
| `scope` | `base-to-snapshot-path-state-delta`, changed path count and digest of ordered `{pathBase64, base, snapshot}` records. |
| `changes[]` | Exact path bytes, display path, change kind, base/snapshot entries and each target's entry/result. |
| `summaries[]` | Matched and total paths per target; `matchesScope` is true only for a nonempty scope with every path matched. |
| `receiptDigest` | SHA-256 of the entire envelope excluding this field, using canonical JSON hashing from `tools/slo/catalogue.mjs`. |

Entries contain mode, object type and object ID; `null` means absent. File contents are not included.
Paths are sorted by raw bytes. `pathBase64` is the lossless identity; `path` is UTF-8 display text
or `null` for a non-UTF-8 path. TSV cells are JSON values, so embedded tabs and newlines cannot
create extra columns or rows. JSON is the authoritative comparison artifact, not the TSV.

The scope contains changed leaf paths between base and snapshot. Unchanged paths and unrelated changes
in a target are outside this comparison. Renames are checked as removal of the old path plus
addition of the new path, without similarity guessing. Copies add a destination. Executable modes,
symlinks and submodule commit IDs participate in equality. No submodule is fetched or checked out.
Parent directories are not separate scope entries. At a scoped path, a directory replacing a file
is a tree entry, not absence; its mode/type/object ID participates in the comparison as well.
Empty tree-only additions are outside this leaf-path scope.

| Result | Meaning |
| --- | --- |
| `MATCH` | Target and snapshot have the same mode, object type and ID at this path. |
| `MATCH_ABSENT` | The snapshot removes the path and the target also lacks it. |
| `ABSENT` | The snapshot requires an entry that is absent in the target. |
| `PRESENT_AFTER_DELETE` | The snapshot removes the path but the target still contains an entry. |
| `DIFFERS` | Both entries exist but their mode, type or ID differs. |

This proves exact scoped tree-state equality at the pinned inputs, not semantic equivalence or
whether a commit was previously merged. A later edit to the same file can differ despite retaining
the candidate's behavior. Such a case needs owner assessment; the collector does not guess at hunks.
It also does not establish artifact availability, qualification, deployment or product acceptance.

## Bind it to an estate assessment

The estate supplies its existing assessment with:

- `evidence.integration.comparisonReceipt` equal to the receipt's `receiptDigest`;
- `comparisonScope` containing `baseCommit`, `snapshotCommit`, `mainCommit` from the receipt's
  respective inputs, and `scopeDigest` equal to `scope.digest`;
- `facts.integration` set to `already-integrated` only when the nonempty scope matches main;
  otherwise `pending` for this exact-state comparison.

The assessment's immutable candidate manifest must cover exactly this comparison scope. The
admission owner verifies that relationship; the collector cannot infer a feature from file paths.
For a subset, retain a separately scoped candidate snapshot and receipt. Whole-tree percentages
or individual matching files do not justify an already-integrated disposition for a mixed candidate.

```powershell
node tools/slo/slo.mjs check-change --file <estate-assessment.json> `
  --comparison <new-receipt.json> --json
```

The checker validates the receipt digest, entries, ordering, derived results and summaries; binds
the assessment to its exact receipt and scope; and rejects contradictory integration facts and
empty scopes. A `sha256:` comparison reference or `comparisonScope` requires `--comparison`.
Existing opaque references to externally verified estate comparison receipts remain supported.
The result retains the comparison digest and scope. `ALREADY_INTEGRATED` exits one because there
is no new admission to perform; the checker does not alter any working copy or ledger.

Digest consistency is not issuer authentication, and offline validation cannot prove that paths
were not omitted from a hand-authored receipt. The admission owner must trust the collector's
provenance or rerun it against the pinned Git objects, and authenticate the estate assessment.
The tool does not sign receipts, register capabilities or grant authority.

## Verification

CI runs the reconciliation and SLO tests together. Git fixture repositories cover additions,
deletions, renames, copies, modes, symlinks, gitlinks, unusual path bytes, moved refs, failed reads,
tampered receipts, scope binding and preservation of staged/unstaged work. No live acceptance
records or ledger observations are created by these tests.

## Export pinned source bytes

```powershell
node tools/reconcile/export-source.mjs --repo C:/lab/repos/sfx-platform `
  --ref <ref-or-commit> --path <repository-relative/path> `
  --out <new-source-file> --receipt <new-source-receipt.json>
```

The ref is resolved once before the source tree and blob are read. Only regular files are exported;
symlinks, directories, gitlinks, absent paths and traversal segments fail explicitly. Git paths use
forward slashes. Bytes are written unchanged, including binary data and line endings. Neither output
may already exist; an already-written first output is retained if writing the second fails.

The `sidefx.git-source-receipt.v1` records requested ref, pinned commit/tree, path, blob ID/type/mode,
byte length and SHA-256 of the raw content. `receiptDigest` covers that metadata using canonical JSON
hashing. This is local evidence for a source handoff, not an upload, artifact-registration receipt or
authorization. The estate owns the subsequent artifact request and verification. Use the
[retained-request runner](../../tools/requests/README.md) for opaque, already-prepared declared inputs.
