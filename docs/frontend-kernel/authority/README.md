# Frontend-kernel declaration selection

This is catalogue input generation only. It declares SQL for the estate's existing
`sql-database-reader`; it never connects to either database and never admits a run.

`tools/frontend-kernel/authority/selection.mjs` exports:

- `storageRequest(providerBytes)` builds the passive store request. Supply the exact admitted
  archive and module byte arrays keyed by the artifact filename and member path. It verifies each
  length and SHA-256 before embedding the locally derived declarations and bytes as escaped SQL
  literals. The runtime input contains no document fields a caller could alter. Provider bytes are
  retained in base64 envelopes whose content digests remain the original byte digests. The SQL result
  includes every stored document; `verifyStorageReadback(providerBytes, answer)` compares those bytes
  and declaration text to the generated payloads.
- `selectionSql()` makes the `read-declaration` SQL from the existing reader SQL. It checks the
  frontend-kernel journal by digest, then leaves the original semantic-definition lookup intact for
  every other digest. The revised command embeds the finished authority's storage digest. The new
  authority and the dependency declaration and artifacts it names are current after activation; the
  legacy selected authority continues to read through its original semantic definition and becomes
  historical at that activation boundary.
- `readDeclarationSteps(priorSteps)` clones the published command's three steps and replaces only
  `prepare`'s SQL statement. It rejects an unexpected command shape and preserves its invocation and
  answer mappings.

The store SQL uses the existing `model.store_declaration` contract. It compares the expected legacy
selected digest under a lock, then stores the forward declaration. The authority row's journal key
records which selected digest it follows; the old semantic definition is not copied or synthesized in
the journal. Journal keys begin with `frontend-kernel:` and are kept separate from capability
identifiers. A mismatch returns `STALE_SELECTED_AUTHORITY`; a conflicting journal chain returns
`STALE_JOURNAL`. The stored documents are read back into the result for catalogue verification.

No storage or reader change is active until its catalogue declaration is published and activated.
