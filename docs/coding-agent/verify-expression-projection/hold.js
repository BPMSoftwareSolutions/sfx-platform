// verify-expression-projection's hold step, as code the linked reader reads into SEJ by rule: what the native leaf answered, with the change
// held to the draft the leaf read by digest, to the projection's revision, circuit and profile, and to the circuit the leaf read by its id;
// whether the draft reads back to the change's SEJ, in canonical form; and the change's own digest, which the verification names it by.
// Each digest is the engine's own (sej/js/declaration.js), which the kernel's json-canonical and sha256 operators answer the same (gen 57).
//
// The reader writes the two calls onto those operators by its revision 41 (docs/frontend-kernel/writing/modules.json). Where a reader
// without that rule leaves them as holes, the step isn't lowered and the form's run is its code's, for qualification only.
import { canonical, sha256 } from '../../../live-circuit/circuit/sej/js/declaration.js';

export function hold(native, projection, change) {
  const held = native.draft !== null && change.draft === sha256(canonical(native.draft)) && change.revision === native.draft.revision && change.pointer === native.draft.pointer
    && change.revision === projection.revision && change.circuit === projection.circuit && change.profile === projection.profile
    && native.circuit === change.circuit && (change.after ?? null) !== null;
  const misread = (native.refused ?? null) !== null || canonical(native.sej) !== canonical(change.after ?? null);
  return { ...native, held, misread, change: sha256(canonical(change)) };
}
