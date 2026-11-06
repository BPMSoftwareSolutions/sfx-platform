# Attach files to an OV3 objective

Explorer accepts multiple files with a typed or dictated request. Choose files together
or reopen the picker to append more. The composer lists them in selection order and
provides a Remove button for each, including files with matching names. Choosing
files only changes the draft. An invalid file stays visible and blocks Run until removed.

Run saves and verifies each file privately, then submits one objective containing all
verified references in order. Each nonempty file may be up to 4 MiB so its base64
and metadata fit one 8 MiB resident kernel envelope. The composer imposes no file-count
or combined-byte cap. Larger individual originals require a transfer that spans envelopes.

| Boundary | Contract used by this delivery |
| --- | --- |
| Composer → signed-in host | Read the existing workspace session. Use the existing `POST /workspace/runs` adapter for each explicit admission and its run/output reads. Preserve the idempotency key on retry. |
| Host → kernel | The existing generic capability observation under `POST /sfx/v1/runs` transports the input unchanged. The host needs only the session, operation and run identity. |
| Consumer → estate artifact writer | Bind `declared-change.v1` to the installed `artifact-change.v1` contract. Supply the caller's principal, a client-generated immutable artifact ID, principal scope, original filename, media type and base64 bytes. Accept a committed artifact row only when its identity, scope, owner, metadata, byte length and SHA-256 match the selection. |
| Consumer → OV3 | Number each source in selection order and bind its verified artifact ID and digest on separate lines in the published objective text input. File bytes and filenames stay out of the instruction text. The signed-in principal accompanies the request. OV3 selects the readers and interprets the sources according to the user's objective. |

Each selection has its own artifact ID, upload key and receipt. A retry reuses completed
uploads and checks any pending writer run. The objective has its own admission key.
Changing its text or attachments gives the edited request a fresh key. Verified uploads
can remain private if a later upload or the objective fails. A changed session requires
new selections. Public publication requires a separate user action.
