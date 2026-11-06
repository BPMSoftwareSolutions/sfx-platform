# Attach a file to an OV3 objective

Explorer accepts one nonempty file up to 4 MiB with a typed or dictated request.
This bound leaves room for base64 and transport metadata in one 8 MiB resident
kernel envelope. Larger originals require a transfer that spans envelopes.
The file picker, filename and Remove control belong to the web and desktop composer.
Choosing a file keeps it in the current draft. Run saves it privately and then
submits the objective. A successful upload can remain in the owner's artifact store
if the subsequent objective admission fails.

| Boundary | Contract used by this delivery |
| --- | --- |
| Composer → signed-in host | Read the existing workspace session. Use the existing `POST /workspace/runs` adapter for each explicit admission and its run/output reads. Preserve the idempotency key on retry. |
| Host → kernel | The existing generic capability observation under `POST /sfx/v1/runs` transports the input unchanged. The host needs only the session, operation and run identity. |
| Consumer → estate artifact writer | Bind `declared-change.v1` to the installed `artifact-change.v1` contract. Supply the caller's principal, a client-generated immutable artifact ID, principal scope, original filename, media type and base64 bytes. Accept a committed artifact row only when its identity, scope, owner, metadata, byte length and SHA-256 match the selection. |
| Consumer → OV3 | Bind the verified artifact ID and digest as separately labelled references in the published objective text input. File bytes and filenames stay out of the instruction text. The signed-in principal accompanies the request. OV3 selects the reader and interprets the source according to the user's objective. |

The composer uses a separate admission key for the objective. A retry of the same
draft reuses its pending key and upload run. Removing or replacing the file starts
a new selection. A changed session requires a new selection. Public publication
requires a separate user action.
