// project-sej-expression's own steps, as code the linked reader reads into SEJ by rule (tools/frontend-kernel/page/lowered-steps.mjs).
//
// take: the sej-source the request is, handed to the projection leaf under the name it reads.
//
// compose: what the leaf wrote, in every profile it pins: the circuit, and for each profile its digest, its language, the file, the source
// named by its digest (the engine's sha256 of its canonical JSON, as the page names it) and every range mapped to its pointer; and how many
// of the circuit's expressions read back by the same profile to the node they came from, an opaque one held where it is refused. It names no
// revision, no selected pointer and no place the source is kept: a bare sej-source names none of them.
import { canonical, sha256 } from '../../../live-circuit/circuit/sej/js/declaration.js';

export function take(source) {
  return { circuit: source };
}

export function compose(written) {
  return { circuit: written.circuit, projections: written.written.map((w) => ({ profile: w.digest, language: w.language, file: w.file,
    source: { contract: w.file, digest: sha256(canonical(w.text)) }, ranges: w.ranges,
    readBack: { expressions: w.back.length, held: w.back.filter((b) => (b.opaque === true ? (b.read.refused ?? null) !== null
      : (b.read.refused ?? null) === null && canonical(b.read.sej) === canonical(b.before))).length } })) };
}
