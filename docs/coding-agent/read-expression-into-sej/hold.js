// read-expression-into-sej's hold step, as code the linked reader reads into SEJ by rule: what the read leaf answered, with the draft held to
// the projection, the circuit and the profile it names, each by digest; the draft's own digest, which the change names it by; and whether
// what was read is the SEJ it came from, in canonical form. Each digest is the engine's own (sej/js/declaration.js: sha256 of canonical
// JSON), which the kernel's json-canonical and sha256 operators answer the same (gen 57). The profile is the one the leaf found by the
// draft's digest among those the dependency pins, and the circuit the one the leaf read, named by its id.
//
// The reader writes the two calls onto those operators by its revision 41 (docs/frontend-kernel/writing/modules.json). Where a reader
// without that rule leaves them as holes, the step isn't lowered and the form's run is its code's, for qualification only.
import { canonical, sha256 } from '../../../live-circuit/circuit/sej/js/declaration.js';

export function hold(read, draft, projection) {
  const held = draft.projection === sha256(canonical(projection)) && projection.revision === draft.revision && projection.circuit === draft.circuit
    && read.circuit === draft.circuit && projection.profile === draft.profile;
  const same = read.read !== null && (read.read.refused ?? null) === null && canonical(read.read.sej) === canonical(read.before);
  return { ...read, held, draft: sha256(canonical(draft)), same };
}
