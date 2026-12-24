// read-expression-into-sej's own decision, as code the linked reader reads into SEJ by rule (tools/frontend-kernel/page/lowered-steps.mjs):
// the change the expression reader answers, held to expression-change.v1, from what the read leaf answered and the hold step held
// (hold.js), the draft it was asked for and the projection it was written from, which names the profile's language. Where the leaf couldn't
// read the circuit, or knows no profile by the draft's digest, nothing is read and it says which (CIRCUIT_UNREAD, PROFILE_UNKNOWN). A draft
// that doesn't hold to what it names is answered DRAFT_STALE, and nothing of it is answered as a change. Otherwise: refused at the range
// the profile can't read, with why in the profile's words; unchanged where it reads back to the SEJ it came from; else one SEJ edit at its
// pointer.
//
// Each refusal's words are language.json's words.codes, filled as the page fills them (expression-commands.test.mjs holds them equal).

function says(code, name, language) {
  return code === 'unsupported' ? [name, ' isn’t in the ', language, ' profile: no form reads it.'].join('')
    : code === 'undeclared' ? ['No step ', name, ': the feature declares no provider for it.'].join('')
      : code === 'unanswered' ? [name, ' hasn’t answered yet where this expression runs.'].join('')
        : code === 'member' ? [name, ' isn’t a member its contract declares.'].join('')
          : code === 'type' ? ['A ', name, ' doesn’t go here: its place takes another type.'].join('')
            : code === 'chained' ? 'A comparison chained to another reads two ways: write each one.'
              : ['The profile can’t read ', name, ' here.'].join('');
}

export function answer(held, draft, projection) {
  if (held.unread.includes('profile')) {
    return { code: 'PROFILE_UNKNOWN', message: 'No profile the expression language declares has the digest the draft names.' };
  }
  if (held.unread.includes('circuit')) {
    return { code: 'CIRCUIT_UNREAD', message: 'The circuit the draft was written from wasn’t handed, and nothing the request names reads it by its digest.' };
  }
  if (held.held !== true) {
    return { code: 'DRAFT_STALE', message: 'The draft doesn’t hold to the projection, the circuit and the profile it names, each by digest.' };
  }
  const change = { contractId: 'expression-change.v1', revision: draft.revision, circuit: draft.circuit, pointer: draft.pointer, profile: draft.profile, draft: held.draft };
  const refused = held.read.refused ?? null;
  if (refused !== null) {
    return { ...change, status: 'refused', before: held.before,
      refused: { code: refused.code, from: refused.from, to: refused.to, name: refused.name, says: says(refused.code, refused.name, projection.language) } };
  }
  if (held.same === true) return { ...change, status: 'unchanged', before: held.before };
  return { ...change, status: 'changed', before: held.before, after: held.read.sej, edit: { source: draft.circuit, change: draft.pointer, to: held.read.sej } };
}
