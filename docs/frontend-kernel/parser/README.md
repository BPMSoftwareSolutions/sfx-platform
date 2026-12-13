# Frontend parser declaration source

`tools/frontend-kernel/parser/declaration.mjs` prepares the `frontend-parser-v1` DEPENDENCY and
provider entry. It retrieves Acorn 8.19.2's official UMD member in memory, checks the expected
length and SHA-256 before using its bytes, and reads the locally authored `detect.js` and `lower.js`
as text. It never installs, imports, parses with or executes any of those files.

The generated operation's only executable input is a literal bundle composed at preparation time
from the verified Acorn bytes and the separately hashed trusted modules. The request is a data
object with `source`, `mapping`, `digest`, `bytes`, `revision`, `model` and `file` fields. Inside the
admitted bundle, Acorn receives `request.source` and `request.mapping.parser.options`; `detect` gets
`{syntax, source, mapping, digest, bytes}`; `lower` gets `{syntax, source, mapping, revision, model,
file}`. The operation returns `{reading}` or `{reading, written}`. No request field is used as
`vm.Script` source.

The full bundle digest and the independent `detect.js` and `lower.js` digests are written into the
generated DEPENDENCY. A changed source changes the generated program and its digest. The generated
documents are candidates for declaration; this tool does not publish, activate or admit them.
