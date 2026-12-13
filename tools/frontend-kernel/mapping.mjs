// @ts-check
// The estate identity and its prior definition come from read-declaration. The digest
// of that stored document and our canonical comparison of its JSON are distinct.
import fs from 'node:fs';
import { problems } from '../../live-circuit/circuit/contract-check.js';
import { canonical, sha256 } from '../../live-circuit/circuit/sej/js/declaration.js';

const load = (/** @type {string} */ file) => JSON.parse(fs.readFileSync(new URL(file, import.meta.url), 'utf8'));
const agent = '../../live-circuit/circuit/agent/';
const declaration = load(agent + 'contracts/declaration.schema.json');
const schema = load(agent + 'frontend/contracts/mechanics.schema.json');
const prior = load('../../docs/frontend-kernel/design/node-syntax-mappings.v1.r2.json');
export const foundation = load('../../live-circuit/circuit/api-catalogue/data/consumers/frontend-kernel.json').makes.find(
  (/** @type {any} */ m) => m.kind === 'foundation');
export const hash = (/** @type {any} */ value) => sha256(canonical(value));

/** @param {any} d */
function authority(d) {
  const errors = problems(declaration, d);
  if (errors.length) throw Error(errors.join('\n'));
  const { kind, namespace, id, revision, revisions, current } = d;
  if (!current || revisions !== revision || kind !== 'AUTHORITY' || namespace !== 'sidefx:authorities'
      || id !== foundation.addition.authority || d.declaration?.format !== 'sidefx-semantic-definition.v1'
      || canonical(d.declaration.address) !== canonical({ kind, namespace, id })
      || d.declaration.semantics?.authorityId !== id || d.declaration.semantics.language !== 'node')
    throw Error('Wrong or superseded Node mapping authority');
}

/** A forward definition. Keep the existing reader's parser and its ordinary JavaScript
 * and TypeScript mappings. The frontend rules have a separate parser selection.
 * @param {any} rules @param {any} [base] */
export function proposal(rules, base = prior) {
  authority(base);
  const { basis } = foundation.addition;
  if (base.digest !== basis.digest || base.revision !== basis.revision || hash(base.declaration) !== basis.canonical)
    throw Error('The Node mapping basis changed');
  const { $schema, parser: { module, ...parser }, ...mapping } = rules;
  const frontend = { ...mapping, parser };
  const definition = structuredClone(base.declaration);
  definition.semantics.frontend = frontend;
  return { follows: base.digest, definition };
}

/** Build the view's mechanics from the selected authority only. A caller-supplied
 * parser identity, a stale read or matching writing templates alone prove nothing.
 * @param {any} d @param {any} rules */
export function mechanicsOf(d, rules) {
  authority(d);
  const { id, revision, digest } = d;
  const candidate = proposal(rules);
  if (d.follows !== candidate.follows || revision !== foundation.addition.basis.revision + 1
      || digest === candidate.follows || hash(d.declaration) !== hash(candidate.definition)
      || hash(d.declaration) !== foundation.addition.canonical)
    throw Error('The selected Node mapping differs from the forward definition');
  const frontend = d.declaration.semantics.frontend;
  const result = { $schema: schema.properties.$schema.const, ...frontend,
    parser: { ...frontend.parser, authority: { id, revision, digest } } };
  const errors = problems(schema, result);
  if (errors.length) throw Error(errors.join('\n'));
  return result;
}
