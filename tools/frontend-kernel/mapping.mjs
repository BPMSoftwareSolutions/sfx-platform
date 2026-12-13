// @ts-check
// The estate identity and its prior definition come from read-declaration. The digest
// of that stored document and our canonical comparison of its JSON are distinct.
import fs from 'node:fs';
import { problems } from '../../live-circuit/circuit/contract-check.js';
import { selectedRules } from '../../live-circuit/circuit/agent/js/frontend-reading.js';
import { canonical, sha256 } from '../../live-circuit/circuit/sej/js/declaration.js';

const load = (/** @type {string} */ file) => JSON.parse(fs.readFileSync(new URL(file, import.meta.url), 'utf8'));
const agent = '../../live-circuit/circuit/agent/';
const declaration = load(agent + 'contracts/declaration.schema.json');
const contracts = new Map([['contracts/declaration.schema.json', declaration],
  ['frontend/contracts/mechanics.schema.json', load(agent + 'frontend/contracts/mechanics.schema.json')]]);
export const dependency = load('../../docs/frontend-kernel/design/acorn-v1.json');
const questionSchema = load(agent + 'frontend/contracts/frontend-turn.schema.json');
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
  const { runtimes, operations, dependencyId } = dependency.semantics;
  const parse = operations[0].programs.node[0];
  if (parser.word !== runtimes.node.package || parser.version !== runtimes.node.version
      || parse.invocation !== runtimes.node.export || hash(parse.arguments[1].value) !== hash(parser.options))
    throw Error('The frontend parser differs from its dependency');
  definition.semantics.frontend = frontend;
  definition.semantics.frontendQuestions = questionSchema;
  definition.semantics.frontendParser = { dependencyId, operationId: operations[0].operationId, canonical: hash(dependency) };
  return { follows: base.digest, definition };
}

/** Build the view's mechanics from the selected authority only. A caller-supplied
 * parser identity, a stale read or matching writing templates alone prove nothing.
 * @param {any} d @param {any} rules */
export function mechanicsOf(d, rules) {
  const candidate = proposal(rules);
  const result = selectedRules(d, d, foundation, contracts);
  if (!result || hash(d.declaration) !== hash(candidate.definition))
    throw Error('The selected Node mapping differs from the forward definition');
  return result;
}
