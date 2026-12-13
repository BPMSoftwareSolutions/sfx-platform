# Frontend reading provider

The [generator](../../../tools/frontend-kernel/parser/declaration.mjs) prepares an estate
`DEPENDENCY` and Node provider entry for `frontend-parser-v1`. It verifies the Acorn 8.19.2
archive by byte length, SHA-256 and SHA-512, then checks the SHA-256 and size of the UMD
member against the [dependency](../design/acorn-v1.json). It reads the [detector](../reading/detect.js),
[writer](../writing/lower.js) and [answer](answer.js) as text, normalizing their line endings to LF.
It hashes each module and the complete program. Nothing in the platform loads Acorn.

The Node program accepts `{request}`. The command supplies the original file name, text, digest,
byte count, selected mapping and authority, archive and member digests and the frontend questions.
The program refuses an unsuccessful read or mismatched artifact identity before loading the
parser. Only a trusted literal reaches `vm.Script`. The file is data passed to Acorn. The
operation disables string and WebAssembly code generation and limits evaluation to ten seconds.
It returns the complete `agent-occurrence.v1` response with the reading, optional writing and
optional original source. The current revision applies by default when a model share is supplied.

The [local qualification](local-qualification.json) records the complete answer digests from
the Node provider, the program identity and the staging basis used in the comparison. It
does not record an activation. The catalogue tool never uses it to select a definition,
admit a program or populate a client. The [adoption record](../README.md#step-4-preparation)
tracks the remaining live proof.
