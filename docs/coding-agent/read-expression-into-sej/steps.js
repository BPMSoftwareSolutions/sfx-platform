// read-expression-into-sej's own step, as code the linked reader reads into SEJ by rule (tools/frontend-kernel/page/lowered-steps.mjs):
// the change the expression reader answers, held to expression-change.v1, from what the language step read (language.mjs read-draft) and
// the draft it was asked for. Unchanged where the draft reads back to the SEJ it came from, one SEJ edit at its pointer otherwise, or the
// range it refuses and why.

export function answer(read, draft) {
  const change = { contractId: 'expression-change.v1', revision: draft.revision, circuit: draft.circuit, pointer: draft.pointer, profile: draft.profile, draft: read.draft };
  if (read.refused) {
    return { ...change, status: 'refused', before: read.before, refused: { code: read.refused.code, from: read.refused.from, to: read.refused.to, name: read.refused.name, says: read.refused.says } };
  }
  if (read.same) return { ...change, status: 'unchanged', before: read.before };
  return { ...change, status: 'changed', before: read.before, after: read.sej, edit: { source: draft.circuit, change: draft.pointer, to: read.sej } };
}
